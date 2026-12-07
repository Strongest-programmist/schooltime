import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "SchoolTime — МАОУ Лицей №67",
  description: "Расписание занятий МАОУ Лицей №67",
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ru"><body>{children}</body></html>;
}