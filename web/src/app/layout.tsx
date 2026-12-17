import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Synapse | ระบบจัดการธุรกิจและ AI",
  description: "พื้นที่จัดการข้อมูลธุรกิจและ AI ผู้ช่วยสำหรับเจ้าของธุรกิจ",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="th">
      <body>{children}</body>
    </html>
  );
}
