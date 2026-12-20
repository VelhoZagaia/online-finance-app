import { redirect } from "next/navigation";
import { getUsuario } from "@/lib/dal";
import LoginForm from "@/components/LoginForm";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  // Quem já está logado não precisa ver o login.
  const user = await getUsuario();
  if (user) redirect("/saldos");

  return (
    <div className="auth-page">
      <div className="auth-card">
        <img className="auth-logo" src="/icons/logoAPP.svg" width={44} height={44} alt="" />
        <h1 className="auth-title">finanças</h1>
        <p className="auth-sub">entre na sua conta para acessar seus dados</p>
        <LoginForm />
      </div>
    </div>
  );
}
