import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SchoolTime — Лицей №67",
  description: "Расписание Лицея №67",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
