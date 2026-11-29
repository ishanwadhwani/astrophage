"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { ShieldCheck, Eye, EyeOff, Check, Loader2, Mail } from "lucide-react";

import { changePassword, getUser } from "@/lib/auth";
import { useToast } from "@/components/ui/Toast";
import { getApiErrorMessage } from "@/lib/apiError";

type PasswordForm = {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
};

const inp =
  "w-full px-3.5 py-2.5 bg-background border border-input rounded-xl text-sm text-foreground outline-none transition-all duration-150 placeholder:text-muted-foreground/50 focus:border-primary focus:ring-2 focus:ring-primary/10";
const inpErr =
  "w-full px-3.5 py-2.5 bg-destructive/5 border border-destructive rounded-xl text-sm text-foreground outline-none transition-all duration-150 focus:ring-2 focus:ring-destructive/15";
const lbl =
  "block text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5";

function PasswordField({
  label,
  error,
  show,
  onToggle,
  ...rest
}: {
  label: string;
  error?: string;
  show: boolean;
  onToggle: () => void;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label className={lbl}>{label}</label>
      <div className="relative">
        <input
          type={show ? "text" : "password"}
          className={`${error ? inpErr : inp} pr-10`}
          {...rest}
        />
        <button
          type="button"
          onClick={onToggle}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
          tabIndex={-1}
        >
          {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
      {error && <p className="text-xs text-destructive mt-1.5">{error}</p>}
    </div>
  );
}

export default function SecuritySection() {
  const { success, error } = useToast();
  const [email, setEmail] = useState<string | null>(null);
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  useEffect(() => {
    setEmail(getUser()?.email ?? null);
  }, []);

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PasswordForm>();

  const newPassword = watch("newPassword");

  const onSubmit = async (values: PasswordForm) => {
    try {
      await changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      success("Password changed", "Your password has been updated.");
      reset();
    } catch (err) {
      error(
        "Failed to change password",
        getApiErrorMessage(
          err,
          "Please check your current password and try again.",
        ),
      );
    }
  };

  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden">
      {/* Card header */}
      <div className="px-6 py-5 border-b border-border flex items-center gap-3">
        <div className="w-9 h-9 rounded-xl bg-chart-5/10 flex items-center justify-center shrink-0">
          <ShieldCheck className="w-4 h-4 text-chart-5" />
        </div>
        <div>
          <h2 className="text-sm font-bold text-foreground">Security</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Update your account password
          </p>
        </div>
      </div>

      {/* Account identity — read-only */}
      <div className="px-6 py-5 border-b border-border">
        <div className="flex items-center gap-3 mb-3">
          <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 shrink-0">
            Account
          </span>
          <div className="flex-1 h-px bg-border/60" />
        </div>
        <div>
          <label className={lbl}>Email Address</label>
          <div className="flex items-center gap-2.5 px-3.5 py-2.5 bg-muted/50 border border-border rounded-xl">
            <Mail className="w-4 h-4 text-muted-foreground shrink-0" />
            <span className="text-sm text-foreground">{email ?? "—"}</span>
          </div>
          <p className="text-xs text-muted-foreground mt-1.5">
            Email cannot be changed here. Contact support if you need to update
            it.
          </p>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit(onSubmit)} className="px-6 py-6 space-y-5">
        <div className="flex items-center gap-3 mb-2">
          <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 shrink-0">
            Change Password
          </span>
          <div className="flex-1 h-px bg-border/60" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <PasswordField
              label="Current Password"
              show={showCurrent}
              onToggle={() => setShowCurrent((v) => !v)}
              placeholder="Enter your current password"
              error={errors.currentPassword?.message}
              {...register("currentPassword", {
                required: "Current password is required",
              })}
            />
          </div>

          <PasswordField
            label="New Password"
            show={showNew}
            onToggle={() => setShowNew((v) => !v)}
            placeholder="At least 8 characters"
            error={errors.newPassword?.message}
            {...register("newPassword", {
              required: "New password is required",
              minLength: {
                value: 8,
                message: "Password must be at least 8 characters",
              },
            })}
          />

          <PasswordField
            label="Confirm New Password"
            show={showConfirm}
            onToggle={() => setShowConfirm((v) => !v)}
            placeholder="Repeat new password"
            error={errors.confirmPassword?.message}
            {...register("confirmPassword", {
              required: "Please confirm your new password",
              validate: (v) => v === newPassword || "Passwords do not match",
            })}
          />
        </div>

        <div className="flex justify-end pt-3 mt-1 border-t border-border">
          <button
            type="submit"
            disabled={isSubmitting}
            className="flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground text-sm font-semibold rounded-xl hover:bg-primary/90 disabled:opacity-50 transition-all active:scale-[0.98] shadow-sm shadow-primary/20"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Updating…
              </>
            ) : (
              <>
                <Check className="w-3.5 h-3.5" />
                Update Password
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
