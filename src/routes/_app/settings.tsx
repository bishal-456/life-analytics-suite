import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/ui-kit";
import { Eye, EyeOff, Loader2, Shield, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/settings")({ component: SettingsPage });

function PasswordInput({ value, onChange, placeholder, id }: {
  value: string; onChange: (v: string) => void; placeholder: string; id?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        type={show ? "text" : "password"}
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-xl border bg-background px-3.5 py-2.5 pr-10 text-sm outline-none ring-ring/30 transition focus:border-primary focus:ring-2"
      />
      <button
        type="button"
        onClick={() => setShow(s => !s)}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition hover:text-foreground"
        tabIndex={-1}
      >
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

function SettingsPage() {
  const { user } = useAuth();
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const passwordsMatch = newPw === confirmPw;
  const canSubmit = !!currentPw && newPw.length >= 6 && passwordsMatch && !busy;

  const changePassword = async () => {
    if (!user?.email) return;
    if (!currentPw) return toast.error("Enter your current password");
    if (newPw.length < 6) return toast.error("New password must be at least 6 characters");
    if (!passwordsMatch) return toast.error("New passwords don't match");

    setBusy(true);

    const { error: verifyError } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: currentPw,
    });
    if (verifyError) {
      toast.error("Current password is incorrect");
      setBusy(false);
      return;
    }

    const { error } = await supabase.auth.updateUser({ password: newPw });
    setBusy(false);
    if (error) { toast.error(error.message); return; }

    toast.success("Password changed successfully!");
    setDone(true);
    setCurrentPw(""); setNewPw(""); setConfirmPw("");
    setTimeout(() => setDone(false), 4000);
  };

  return (
    <div>
      <PageHeader title="Settings" subtitle="Manage your account preferences" />

      <div className="max-w-md space-y-5">
        {/* Change Password Card */}
        <div className="rounded-2xl border bg-card p-5 shadow-sm">
          <div className="mb-5 flex items-center gap-3">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-primary">
              <Shield className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold">Change Password</h2>
              <p className="text-xs text-muted-foreground">You'll need your current password to make changes</p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label htmlFor="current-pw" className="mb-1.5 block text-xs font-medium text-muted-foreground">
                Current password
              </label>
              <PasswordInput id="current-pw" value={currentPw} onChange={setCurrentPw} placeholder="Enter your current password" />
            </div>

            <div className="border-t pt-4">
              <div>
                <label htmlFor="new-pw" className="mb-1.5 block text-xs font-medium text-muted-foreground">
                  New password
                </label>
                <PasswordInput id="new-pw" value={newPw} onChange={setNewPw} placeholder="At least 6 characters" />
              </div>

              <div className="mt-3">
                <label htmlFor="confirm-pw" className="mb-1.5 block text-xs font-medium text-muted-foreground">
                  Confirm new password
                </label>
                <PasswordInput id="confirm-pw" value={confirmPw} onChange={setConfirmPw} placeholder="Type new password again" />
              </div>

              {confirmPw.length > 0 && (
                <div className={`mt-2 flex items-center gap-1.5 text-xs font-medium ${passwordsMatch ? "text-success" : "text-destructive"}`}>
                  {passwordsMatch
                    ? <><CheckCircle2 className="h-3.5 w-3.5" /> Passwords match</>
                    : "Passwords don't match"}
                </div>
              )}
            </div>
          </div>

          {done && (
            <div className="mt-4 flex items-center gap-2 rounded-xl bg-success/10 px-3 py-2.5 text-sm font-medium text-success">
              <CheckCircle2 className="h-4 w-4" />
              Password changed successfully!
            </div>
          )}

          <button
            onClick={changePassword}
            disabled={!canSubmit}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-primary py-2.5 text-sm font-semibold text-primary-foreground shadow-elegant disabled:opacity-50 transition hover:opacity-95"
          >
            {busy ? <><Loader2 className="h-4 w-4 animate-spin" /> Changing…</> : "Change password"}
          </button>
        </div>

        {/* Account info */}
        <div className="rounded-2xl border bg-card p-5 shadow-sm">
          <h2 className="mb-3 text-sm font-bold">Account</h2>
          <div className="rounded-xl bg-secondary/40 px-4 py-3">
            <div className="text-xs text-muted-foreground">Email address</div>
            <div className="mt-0.5 text-sm font-medium">{user?.email}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
