import * as FileSystem from "expo-file-system/legacy";

type MaterialPdfInput = {
  title: string;
  courseName: string;
  meetingLabel?: string | null;
  date: string;
  summary: string;
  topics: string[];
  assignment: string;
  readingMinutes: number;
  driveUrl?: string | null;
  createdByName?: string | null;
};

const sanitizeFileSegment = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "materi";

export const createMaterialPdf = async (
  materialId: string,
  input: MaterialPdfInput,
) => {
  const { PDFDocument, StandardFonts, rgb } = await import(
    "pdf-lib/dist/pdf-lib.esm.js"
  );

  const pdfDoc = await PDFDocument.create();
  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const margin = 44;
  const wrapWidth = pageWidth - margin * 2;
  const lineGap = 5;
  const sectionGap = 18;
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const textColor = rgb(0.09, 0.14, 0.18);
  const mutedColor = rgb(0.39, 0.46, 0.53);
  const accentColor = rgb(0.14, 0.36, 0.35);

  let page = pdfDoc.addPage([pageWidth, pageHeight]);
  let cursorY = pageHeight - margin;

  const ensureSpace = (requiredHeight: number) => {
    if (cursorY - requiredHeight > margin) return;
    page = pdfDoc.addPage([pageWidth, pageHeight]);
    cursorY = pageHeight - margin;
  };

  const wrapText = (
    text: string,
    fontSize: number,
    font: typeof fontRegular,
    maxWidth: number,
  ) => {
    const words = text.split(/\s+/).filter(Boolean);
    const lines: string[] = [];
    let currentLine = "";

    words.forEach((word) => {
      const nextLine = currentLine ? `${currentLine} ${word}` : word;
      const width = font.widthOfTextAtSize(nextLine, fontSize);
      if (width <= maxWidth) {
        currentLine = nextLine;
        return;
      }

      if (currentLine) {
        lines.push(currentLine);
      }
      currentLine = word;
    });

    if (currentLine) {
      lines.push(currentLine);
    }

    return lines.length > 0 ? lines : [text];
  };

  const drawParagraph = (
    text: string,
    options?: {
      size?: number;
      bold?: boolean;
      color?: ReturnType<typeof rgb>;
    },
  ) => {
    const size = options?.size ?? 11;
    const font = options?.bold ? fontBold : fontRegular;
    const color = options?.color ?? textColor;
    const lines = wrapText(text, size, font, wrapWidth);
    const requiredHeight = lines.length * (size + lineGap);
    ensureSpace(requiredHeight);

    lines.forEach((line) => {
      page.drawText(line, {
        x: margin,
        y: cursorY,
        size,
        font,
        color,
      });
      cursorY -= size + lineGap;
    });
  };

  const drawListItem = (text: string) => {
    drawParagraph(`- ${text}`, { size: 10 });
  };

  const drawSection = (title: string, body?: string | null) => {
    drawParagraph(title, { size: 13, bold: true, color: accentColor });
    if (body?.trim()) {
      drawParagraph(body.trim(), { size: 11 });
    } else {
      drawParagraph("Belum ada isi untuk bagian ini.", {
        size: 10,
        color: mutedColor,
      });
    }
    cursorY -= sectionGap;
  };

  drawParagraph("Backup Materi Perkuliahan", {
    size: 18,
    bold: true,
    color: accentColor,
  });
  drawParagraph(input.title, { size: 16, bold: true });
  drawParagraph(
    [
      `Mata kuliah: ${input.courseName}`,
      `Pertemuan: ${input.meetingLabel?.trim() || "Tanpa label"}`,
      `Dosen: ${input.createdByName?.trim() || "Tidak diketahui"}`,
      `Tanggal rilis: ${input.date}`,
      `Estimasi baca: ${input.readingMinutes} menit`,
    ].join(" | "),
    { size: 10, color: mutedColor },
  );
  cursorY -= 10;

  drawSection("Ringkasan Materi", input.summary);

  drawParagraph("Topik Bahasan", { size: 13, bold: true, color: accentColor });
  if (input.topics.length === 0) {
    drawParagraph("Belum ada topik yang dicantumkan.", {
      size: 10,
      color: mutedColor,
    });
  } else {
    input.topics.forEach((topic) => drawListItem(topic));
  }
  cursorY -= sectionGap;

  drawSection("Catatan / Tugas", input.assignment);

  drawParagraph("Link Referensi Drive", {
    size: 13,
    bold: true,
    color: accentColor,
  });
  drawParagraph(input.driveUrl?.trim() || "Belum ada link Google Drive.", {
    size: 10,
    color: input.driveUrl?.trim() ? textColor : mutedColor,
  });

  const pdfBase64 = await pdfDoc.saveAsBase64({ dataUri: false });
  const fileName = `${sanitizeFileSegment(input.title)}.pdf`;
  const fileUri = `${FileSystem.cacheDirectory ?? FileSystem.documentDirectory}${materialId}-${fileName}`;

  await FileSystem.writeAsStringAsync(fileUri, pdfBase64, {
    encoding: FileSystem.EncodingType.Base64,
  });

  return {
    fileUri,
    fileName,
  };
};
