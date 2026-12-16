import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Member, Project, Task } from '../types';
import {
  formatDateVN,
  formatMonthVN,
  getTodayISO,
  isTaskOverdue,
  matchesMonthFilter,
  slugifyFilename,
} from './formatters';

interface CachedFonts {
  regular: string;
  bold: string;
}

let cachedFonts: CachedFonts | null = null;

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

async function loadDejaVuFonts(): Promise<CachedFonts> {
  if (cachedFonts) return cachedFonts;

  const baseRaw = import.meta.env.BASE_URL || '/';
  const base = baseRaw.endsWith('/') ? baseRaw : `${baseRaw}/`;

  const [regularRes, boldRes] = await Promise.all([
    fetch(`${base}fonts/DejaVuSans.ttf`),
    fetch(`${base}fonts/DejaVuSans-Bold.ttf`),
  ]);

  if (!regularRes.ok || !boldRes.ok) {
    throw new Error('Không thể tải phông chữ tiếng Việt để xuất PDF.');
  }

  const [regularBuf, boldBuf] = await Promise.all([
    regularRes.arrayBuffer(),
    boldRes.arrayBuffer(),
  ]);

  cachedFonts = {
    regular: arrayBufferToBase64(regularBuf),
    bold: arrayBufferToBase64(boldBuf),
  };
  return cachedFonts;
}

function registerVietnameseFont(doc: jsPDF, fonts: CachedFonts) {
  doc.addFileToVFS('DejaVuSans.ttf', fonts.regular);
  doc.addFont('DejaVuSans.ttf', 'DejaVuSans', 'normal');

  doc.addFileToVFS('DejaVuSans-Bold.ttf', fonts.bold);
  doc.addFont('DejaVuSans-Bold.ttf', 'DejaVuSans', 'bold');

  doc.setFont('DejaVuSans', 'normal');
}

function sortMemberTasksForPlan(tasks: Task[]): Task[] {
  const priorityRank: Record<Task['priority'], number> = {
    Cao: 0,
    'Trung bình': 1,
    Thấp: 2,
  };
  return [...tasks].sort((a, b) => {
    const aDone = a.status === 'Hoàn thành' ? 1 : 0;
    const bDone = b.status === 'Hoàn thành' ? 1 : 0;
    if (aDone !== bDone) return aDone - bDone;

    const aOverdue = isTaskOverdue(a) ? 0 : 1;
    const bOverdue = isTaskOverdue(b) ? 0 : 1;
    if (aOverdue !== bOverdue) return aOverdue - bOverdue;

    if (priorityRank[a.priority] !== priorityRank[b.priority]) {
      return priorityRank[a.priority] - priorityRank[b.priority];
    }
    return (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31');
  });
}

function renderMemberSectionToPdf(
  doc: jsPDF,
  member: Member,
  memberTasks: Task[],
  projectMap: Map<string, Project>,
  monthFilter: string
) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  const periodLabel = formatMonthVN(monthFilter);
  const todayStr = formatDateVN(getTodayISO());

  // Header Band
  doc.setFillColor(30, 64, 175); // blue-800
  doc.rect(margin, 14, contentWidth, 1.5, 'F');

  doc.setFont('DejaVuSans', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(30, 64, 175);
  doc.text('CÔNG TY HOÀNG GIA — THIẾT KẾ TÀU THỦY', margin, 22);

  doc.setFont('DejaVuSans', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`Ngày xuất: ${todayStr}`, pageWidth - margin, 22, { align: 'right' });

  doc.setFont('DejaVuSans', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  doc.text('KẾ HOẠCH CÔNG VIỆC NHÂN SỰ', margin, 31);

  doc.setFont('DejaVuSans', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(37, 99, 235);
  doc.text(`Kỳ kế hoạch: ${periodLabel}`, margin, 37.5);

  // Employee Info Box
  const infoY = 42;
  const infoHeight = 20;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, infoY, contentWidth, infoHeight, 2, 2, 'FD');

  doc.setFont('DejaVuSans', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Nhân sự thực hiện:', margin + 4, infoY + 7);
  doc.text('Chức vụ:', margin + 4, infoY + 14.5);

  doc.setFont('DejaVuSans', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(member.name, margin + 38, infoY + 7);

  doc.setFont('DejaVuSans', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  doc.text(member.role || '—', margin + 38, infoY + 14.5);

  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Email:', margin + contentWidth * 0.55, infoY + 7);
  doc.setTextColor(51, 65, 85);
  doc.text(member.email || '—', margin + contentWidth * 0.55 + 13, infoY + 7);

  // Summary Stats Strip
  const total = memberTasks.length;
  const inProgressOrTodo = memberTasks.filter(
    (t) => t.status === 'Cần làm' || t.status === 'Đang thực hiện'
  ).length;
  const reviewCount = memberTasks.filter((t) => t.status === 'Chờ duyệt').length;
  const doneCount = memberTasks.filter((t) => t.status === 'Hoàn thành').length;
  const overdueCount = memberTasks.filter((t) => isTaskOverdue(t)).length;

  const statsY = infoY + infoHeight + 4;
  const boxGap = 3;
  const boxWidth = (contentWidth - boxGap * 3) / 4;
  const statsItems = [
    { label: 'Tổng đầu việc', value: String(total), color: [15, 23, 42] as [number, number, number] },
    {
      label: 'Đang thực hiện / Cần làm',
      value: String(inProgressOrTodo),
      color: [29, 78, 216] as [number, number, number],
    },
    {
      label: 'Hoàn thành / Chờ duyệt',
      value: `${doneCount} / ${reviewCount}`,
      color: [4, 120, 87] as [number, number, number],
    },
    {
      label: 'Quá hạn',
      value: String(overdueCount),
      color: overdueCount > 0 ? ([190, 18, 60] as [number, number, number]) : ([100, 116, 139] as [number, number, number]),
    },
  ];

  statsItems.forEach((item, idx) => {
    const bx = margin + idx * (boxWidth + boxGap);
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(bx, statsY, boxWidth, 14.5, 1.5, 1.5, 'FD');

    doc.setFont('DejaVuSans', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(item.label, bx + 3, statsY + 5.2);

    doc.setFont('DejaVuSans', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(item.color[0], item.color[1], item.color[2]);
    doc.text(item.value, bx + 3, statsY + 11.8);
  });

  const tableStartY = statsY + 19;

  if (memberTasks.length === 0) {
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margin, tableStartY, contentWidth, 22, 2, 2, 'FD');
    doc.setFont('DejaVuSans', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Không có công việc nào được phân công cho ${member.name} trong ${periodLabel}.`,
      pageWidth / 2,
      tableStartY + 12.5,
      { align: 'center' }
    );
    drawSignatureBlock(doc, tableStartY + 32, member.name, margin, contentWidth);
    return;
  }

  const sorted = sortMemberTasksForPlan(memberTasks);
  const rows = sorted.map((task, index) => {
    const projectName = projectMap.get(task.projectId)?.name || '—';
    const overdue = isTaskOverdue(task);
    const displayTitle = task.taskCode
      ? `[${task.taskCode}] ${task.title}`
      : task.title;
    const titleWithNotes = task.notes
      ? `${displayTitle}\nGhi chú: ${task.notes}`
      : displayTitle;
    const dueLabel = task.dueDate
      ? overdue
        ? `${formatDateVN(task.dueDate)}\n(Quá hạn)`
        : formatDateVN(task.dueDate)
      : '—';

    return [
      String(index + 1),
      task.dossierCode || '—',
      titleWithNotes,
      projectName,
      task.priority,
      task.status,
      dueLabel,
    ];
  });

  autoTable(doc, {
    startY: tableStartY,
    margin: { left: margin, right: margin, bottom: 20 },
    head: [['STT', 'Mã hồ sơ', 'Nội dung công việc & Ghi chú', 'Dự án', 'Ưu tiên', 'Trạng thái', 'Hạn chót']],
    body: rows,
    theme: 'grid',
    styles: {
      font: 'DejaVuSans',
      fontStyle: 'normal',
      fontSize: 8.2,
      cellPadding: 2.8,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
      valign: 'top',
      overflow: 'linebreak',
    },
    headStyles: {
      font: 'DejaVuSans',
      fontStyle: 'bold',
      fontSize: 8.2,
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      lineColor: [203, 213, 225],
      lineWidth: 0.25,
    },
    alternateRowStyles: {
      fillColor: [250, 252, 255],
    },
    columnStyles: {
      0: { cellWidth: 9, halign: 'center' },
      1: { cellWidth: 22 },
      2: { cellWidth: 54 },
      3: { cellWidth: 34 },
      4: { cellWidth: 18, halign: 'center' },
      5: { cellWidth: 23, halign: 'center' },
      6: { cellWidth: 22, halign: 'center' },
    },
    didParseCell: (data) => {
      if (data.section !== 'body') return;
      const task = sorted[data.row.index];
      if (!task) return;

      if (data.column.index === 6 && isTaskOverdue(task)) {
        data.cell.styles.textColor = [190, 18, 60];
        data.cell.styles.fontStyle = 'bold';
      }
      if (data.column.index === 5 && task.status === 'Hoàn thành') {
        data.cell.styles.textColor = [4, 120, 87];
      }
      if (data.column.index === 4 && task.priority === 'Cao') {
        data.cell.styles.textColor = [190, 18, 60];
        data.cell.styles.fontStyle = 'bold';
      }
    },
  });

  const lastY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY || tableStartY + 40;

  drawSignatureBlock(doc, lastY + 10, member.name, margin, contentWidth);
}

function drawSignatureBlock(
  doc: jsPDF,
  startY: number,
  memberName: string,
  margin: number,
  contentWidth: number
) {
  const pageHeight = doc.internal.pageSize.getHeight();
  let y = startY;
  if (y + 28 > pageHeight - 14) {
    doc.addPage();
    y = 22;
  }

  const leftCenter = margin + contentWidth * 0.25;
  const rightCenter = margin + contentWidth * 0.75;

  doc.setFont('DejaVuSans', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text('QUẢN LÝ DỰ ÁN / PHÊ DUYỆT', leftCenter, y, { align: 'center' });
  doc.text('NHÂN SỰ THỰC HIỆN', rightCenter, y, { align: 'center' });

  doc.setFont('DejaVuSans', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(100, 116, 139);
  doc.text('(Ký và ghi rõ họ tên)', leftCenter, y + 4.5, { align: 'center' });
  doc.text('(Ký và ghi rõ họ tên)', rightCenter, y + 4.5, { align: 'center' });

  doc.setFont('DejaVuSans', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);
  doc.text(memberName, rightCenter, y + 23, { align: 'center' });
}

function addPageNumbers(doc: jsPDF) {
  const pageCount = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFont('DejaVuSans', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `Công ty Hoàng Gia · Trang ${i}/${pageCount}`,
      pageWidth / 2,
      pageHeight - 8,
      { align: 'center' }
    );
  }
}

export async function exportMemberPlanPdf(params: {
  member: Member;
  tasks: Task[];
  projects: Project[];
  monthFilter: string;
}): Promise<string> {
  const { member, tasks, projects, monthFilter } = params;
  const fonts = await loadDejaVuFonts();
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  registerVietnameseFont(doc, fonts);

  const projectMap = new Map<string, Project>();
  projects.forEach((p) => projectMap.set(p.id, p));

  const memberTasks = tasks.filter(
    (t) => t.assigneeId === member.id && matchesMonthFilter(t, monthFilter)
  );

  renderMemberSectionToPdf(doc, member, memberTasks, projectMap, monthFilter);
  addPageNumbers(doc);

  const periodSlug = monthFilter === 'all' ? 'tat-ca-thang' : monthFilter;
  const fileName = `Ke-hoach_${slugifyFilename(member.name)}_${periodSlug}.pdf`;
  doc.save(fileName);
  return fileName;
}

export async function exportAllMembersPlansPdf(params: {
  members: Member[];
  tasks: Task[];
  projects: Project[];
  monthFilter: string;
}): Promise<string> {
  const { members, tasks, projects, monthFilter } = params;
  if (members.length === 0) {
    throw new Error('Không có nhân sự nào để xuất kế hoạch PDF.');
  }

  const fonts = await loadDejaVuFonts();
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  registerVietnameseFont(doc, fonts);

  const projectMap = new Map<string, Project>();
  projects.forEach((p) => projectMap.set(p.id, p));

  members.forEach((member, index) => {
    if (index > 0) {
      doc.addPage();
    }
    const memberTasks = tasks.filter(
      (t) => t.assigneeId === member.id && matchesMonthFilter(t, monthFilter)
    );
    renderMemberSectionToPdf(doc, member, memberTasks, projectMap, monthFilter);
  });

  addPageNumbers(doc);

  const periodSlug = monthFilter === 'all' ? 'tat-ca-thang' : monthFilter;
  const fileName = `Ke-hoach-nhan-su_${periodSlug}.pdf`;
  doc.save(fileName);
  return fileName;
}
