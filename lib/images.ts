// ضغط الصور في المتصفح قبل الإرسال — يحافظ على حجم LocalStorage صغيراً.
"use client";

import type { MessageAttachment } from "./types";

export type { MessageAttachment };

const MAX_INPUT_BYTES = 8 * 1024 * 1024; // 8MB قبل الضغط
export const MAX_ATTACHMENTS = 3;
export const MAX_TEXT_BYTES = 200 * 1024; // 200KB للملفات النصية
const MAX_TEXT_CHARS = 12000; // يُقتطع ما زاد — يُضمَّن في نص الرسالة

const TEXT_EXTENSIONS = new Set([
  "txt", "md", "markdown", "json", "csv", "log", "js", "ts", "tsx", "jsx",
  "py", "html", "css", "xml", "yml", "yaml", "toml", "ini", "sql",
]);

/** هل الملف نصي مدعوم (حسب النوع أو الامتداد)؟ */
export function isTextFile(file: File): boolean {
  if (file.type.startsWith("text/")) return true;
  if (file.type === "application/json" || file.type === "application/csv") return true;
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return TEXT_EXTENSIONS.has(ext);
}

/** يقرأ ملفاً نصياً ويعيد مرفقاً (يُضمَّن نصه عند الإرسال) */
export async function readTextFile(file: File): Promise<MessageAttachment> {
  if (!isTextFile(file)) throw new Error("نوع الملف غير مدعوم — الصور أو ملفات نصية (.txt/.md/.json/.csv) فقط.");
  if (file.size > MAX_TEXT_BYTES) throw new Error("الملف النصي أكبر من 200KB.");
  const raw = await file.text();
  const text = raw.length > MAX_TEXT_CHARS ? `${raw.slice(0, MAX_TEXT_CHARS)}\n…[تم اقتطاع ${raw.length - MAX_TEXT_CHARS} حرف]` : raw;
  if (!text.trim()) throw new Error("الملف فارغ.");
  return { name: file.name, contentType: file.type || "text/plain", url: "", text };
}

/** يقرأ الصورة ويعيد ضغطها إلى JPEG بعرض أقصى 1280px */
export async function compressImage(file: File): Promise<MessageAttachment> {
  if (!file.type.startsWith("image/")) throw new Error("الملف ليس صورة.");
  if (file.size > MAX_INPUT_BYTES) throw new Error("حجم الصورة أكبر من 8MB.");

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result ?? ""));
    r.onerror = () => reject(new Error("تعذر قراءة الملف."));
    r.readAsDataURL(file);
  });

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("صورة غير صالحة."));
      i.src = dataUrl;
    });
    const maxSide = 1280;
    const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return { name: file.name, contentType: "image/jpeg", url: dataUrl };
    ctx.drawImage(img, 0, 0, w, h);
    const out = canvas.toDataURL("image/jpeg", 0.8);
    // لو الضغط لم يفد (صور صغيرة) نستخدم الأصل
    return {
      name: file.name,
      contentType: "image/jpeg",
      url: out.length < dataUrl.length ? out : dataUrl,
    };
  } catch {
    return { name: file.name, contentType: file.type, url: dataUrl };
  }
}
