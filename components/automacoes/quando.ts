import { format, isToday, isTomorrow, isYesterday } from "date-fns";

/** «hoje às 14:32», «ontem às 09:10», «12/03 às 08:00». */
export function quando(iso: string): string {
  const d = new Date(iso);
  const hora = format(d, "HH:mm");
  if (isToday(d)) return `hoje às ${hora}`;
  if (isYesterday(d)) return `ontem às ${hora}`;
  if (isTomorrow(d)) return `amanhã às ${hora}`;
  return `${format(d, "dd/MM")} às ${hora}`;
}
