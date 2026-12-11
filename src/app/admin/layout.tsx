import type { Metadata, Viewport } from "next";
import { AdminViewport } from "@/components/admin/admin-viewport";
import { cookies } from "next/headers";
import { AdminThemeProvider } from "@/components/admin/admin-theme";
import "./admin.css";

export const metadata: Metadata = {
  title: "Admin",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const theme =
    (await cookies()).get("shellton-admin-theme")?.value === "dark"
      ? "dark"
      : "light";
  return (
    <AdminThemeProvider initialTheme={theme}>
      <AdminViewport />
      {children}
    </AdminThemeProvider>
  );
}
