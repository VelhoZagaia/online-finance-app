import "../globals.css";
import { Suspense } from "react";
import Sidebar from "@/components/Sidebar";
import AppShell from "@/components/AppShell";
import AddModalProvider from "@/components/AddModalProvider";
import MobileAppBar from "@/components/MobileAppBar";
import MobileNav from "@/components/MobileNav";
import { readDb } from "@/lib/db";
import { requireUser } from "@/lib/dal";
import { logout } from "@/lib/auth-actions";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // Protege todas as páginas do grupo (app): sem sessão, redireciona ao login.
  await requireUser();
  const db = await readDb();
  return (
    <AddModalProvider caixinhas={db.caixinhas}>
      <div className="mobile-topbar-slot">
        <Suspense fallback={null}>
          <MobileAppBar />
        </Suspense>
      </div>
      <div className="app">
        <Sidebar onLogout={logout} />
        <AppShell fontSize={db.settings.fontSize} fontSizeMobile={db.settings.fontSizeMobile}>
          {children}
        </AppShell>
      </div>
      <MobileNav />
    </AddModalProvider>
  );
}
