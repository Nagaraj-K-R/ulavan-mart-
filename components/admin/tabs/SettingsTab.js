"use client";

import React, { useState, useEffect } from "react";
import { Settings, Bot, CheckCircle2, XCircle, AlertCircle, Check, User, Lock, ShieldCheck, Eye, EyeOff } from "lucide-react";

export default function SettingsTab({ onNotify, onBotStatusChanged }) {
  const [adminAccount] = useState(() => {
    if (typeof window !== "undefined") {
      try {
        const rawUser =
          sessionStorage.getItem("ulavan_admin_user") ||
          localStorage.getItem("ulavan_admin_user");
        if (rawUser) {
          const parsed = JSON.parse(rawUser);
          if (parsed?.email || parsed?.role) {
            return {
              email: parsed.email || "admin@ulavansanthai.in",
              role: String(parsed.role || "ADMIN").toUpperCase(),
            };
          }
        }
      } catch {
        // ignore storage parse error
      }
    }
    return {
      email: "admin@ulavansanthai.in",
      role: "ADMIN",
    };
  });
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");
  const [updatingPassword, setUpdatingPassword] = useState(false);

  const [settings, setSettings] = useState({
    platformName: "Ulavan Santhai Direct Agricultural Marketplace",
    supportEmail: "support@ulavansanthai.in",
    supportPhone: "+91 94433 00000",
    operatingState: "Tamil Nadu",
    requirePattaVerification: true,
    autoApprovalBotEnabled: false,
  });
  const [botLogs, setBotLogs] = useState([]);
  const [saving, setSaving] = useState(false);
  const [togglingBot, setTogglingBot] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/v1/admin/settings", { cache: "no-store" });
        const json = await res.json().catch(() => null);
        if (!cancelled && json?.success && json.settings) {
          setSettings((prev) => ({ ...prev, ...json.settings }));
          onBotStatusChanged?.(Boolean(json.settings.autoApprovalBotEnabled));
          if (Array.isArray(json.logs)) setBotLogs(json.logs);
        }
      } catch {
        // ignore initial fetch error
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPasswordError("");
    setPasswordSuccess("");

    if (!currentPassword) {
      setPasswordError("Please enter your current password.");
      return;
    }
    if (!newPassword || newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("New password and confirm password do not match.");
      return;
    }
    if (currentPassword === newPassword) {
      setPasswordError("New password must be different from current password.");
      return;
    }

    setUpdatingPassword(true);
    try {
      const token =
        typeof window !== "undefined"
          ? sessionStorage.getItem("ulavan_admin_token") ||
            localStorage.getItem("ulavan_admin_token") ||
            ""
          : "";

      const headers = { "Content-Type": "application/json" };
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch("/api/v1/admin/change-password", {
        method: "PUT",
        headers,
        body: JSON.stringify({
          email: adminAccount.email,
          currentPassword,
          newPassword,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || json?.success === false) {
        throw new Error(json?.message || json?.error || "Failed to update password");
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordSuccess(json?.message || "Admin password updated successfully.");
      onNotify?.("Admin password updated successfully.");
    } catch (err) {
      const msg = err.message || "Failed to update password";
      setPasswordError(msg);
      onNotify?.(msg, "error");
    } finally {
      setUpdatingPassword(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/v1/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...settings, runNow: false }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) throw new Error(json?.message || "Failed to save settings");
      if (json.settings) setSettings((prev) => ({ ...prev, ...json.settings }));
      onNotify?.("Platform governance settings saved to database.");
    } catch (err) {
      onNotify?.(err.message || "Failed to save settings", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleBot = async () => {
    const prevVal = Boolean(settings.autoApprovalBotEnabled);
    const nextVal = !prevVal;
    setSettings((prev) => ({ ...prev, autoApprovalBotEnabled: nextVal }));
    setTogglingBot(true);
    try {
      const res = await fetch("/api/v1/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...settings, autoApprovalBotEnabled: nextVal, runNow: nextVal }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) throw new Error(json?.message || "Failed to update Bot status");
      setSettings((prev) => ({ ...prev, ...(json.settings || { autoApprovalBotEnabled: nextVal }) }));
      onBotStatusChanged?.(Boolean(json?.settings?.autoApprovalBotEnabled ?? nextVal));
      if (Array.isArray(json.logs)) setBotLogs(json.logs);
      if (nextVal) {
        onNotify?.("Unattended Auto-Approval Bot is now ON.");
        setTimeout(async () => {
          const r2 = await fetch("/api/v1/admin/settings", { cache: "no-store" }).catch(() => null);
          const j2 = r2 ? await r2.json().catch(() => null) : null;
          if (j2?.success && Array.isArray(j2.logs)) setBotLogs(j2.logs);
        }, 1500);
      } else {
        onNotify?.("Unattended Bot turned OFF · Switched to Manual Admin Approval.");
      }
    } catch (err) {
      setSettings((prev) => ({ ...prev, autoApprovalBotEnabled: prevVal }));
      onNotify?.(err.message || "Failed to toggle Auto-Approval Bot", "error");
    } finally {
      setTogglingBot(false);
    }
  };

  const botOn = Boolean(settings.autoApprovalBotEnabled);

  return (
    <div className="space-y-4 sm:space-y-6 animate-in fade-in duration-150">
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200/90 shadow-2xs flex items-center justify-between">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-[#174B35] shadow-xs shrink-0">
            <Settings className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-black text-gray-900">
              Platform Governance &amp; Security Settings
            </h3>
            <p className="text-xs text-gray-500 mt-0.5 leading-relaxed">
              Control platform verification policies, Unattended Auto-Approval Bot, and administrative access
            </p>
          </div>
        </div>
      </div>

      {/* Admin Account & Change Password */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        <div className="bg-white rounded-2xl sm:rounded-3xl border border-gray-200/90 shadow-2xs p-4 sm:p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <User className="w-5 h-5 text-[#174B35]" />
            <h4 className="text-sm sm:text-base font-black text-gray-900">Admin Account</h4>
          </div>

          <div className="space-y-3 pt-1 text-xs sm:text-sm">
            <div className="flex items-center justify-between gap-4 py-2 border-b border-gray-100">
              <span className="font-medium text-gray-500">Email</span>
              <span className="font-bold text-gray-900 truncate">{adminAccount.email}</span>
            </div>
            <div className="flex items-center justify-between gap-4 py-2">
              <span className="font-medium text-gray-500">Role</span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-[#174B35] text-xs font-extrabold">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{adminAccount.role}</span>
              </span>
            </div>
          </div>
        </div>

        <form onSubmit={handleChangePassword} className="bg-white rounded-2xl sm:rounded-3xl border border-gray-200/90 shadow-2xs p-4 sm:p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Lock className="w-5 h-5 text-[#174B35]" />
            <h4 className="text-sm sm:text-base font-black text-gray-900">Change Password</h4>
          </div>

          {passwordError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
              {passwordError}
            </div>
          )}

          {passwordSuccess && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
              {passwordSuccess}
            </div>
          )}

          <div className="space-y-3">
            <div className="relative">
              <input
                type={showCurrentPassword ? "text" : "password"}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Current password"
                aria-label="Current password"
                className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-gray-50 border border-gray-200 text-xs sm:text-sm font-medium text-gray-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#174B35]/20 focus:border-[#174B35]"
              />
              <button
                type="button"
                onClick={() => setShowCurrentPassword((prev) => !prev)}
                className="absolute inset-y-0 right-0 px-3 flex items-center text-gray-400 hover:text-[#174B35] cursor-pointer"
                aria-label={showCurrentPassword ? "Hide current password" : "Show current password"}
              >
                {showCurrentPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            <div className="relative">
              <input
                type={showNewPassword ? "text" : "password"}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (min 8 chars)"
                aria-label="New password"
                className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-gray-50 border border-gray-200 text-xs sm:text-sm font-medium text-gray-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#174B35]/20 focus:border-[#174B35]"
              />
              <button
                type="button"
                onClick={() => setShowNewPassword((prev) => !prev)}
                className="absolute inset-y-0 right-0 px-3 flex items-center text-gray-400 hover:text-[#174B35] cursor-pointer"
                aria-label={showNewPassword ? "Hide new password" : "Show new password"}
              >
                {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            <div className="relative">
              <input
                type={showConfirmPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm new password"
                aria-label="Confirm new password"
                className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-gray-50 border border-gray-200 text-xs sm:text-sm font-medium text-gray-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#174B35]/20 focus:border-[#174B35]"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                className="absolute inset-y-0 right-0 px-3 flex items-center text-gray-400 hover:text-[#174B35] cursor-pointer"
                aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
              >
                {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={updatingPassword}
            className="w-full py-2.5 px-4 rounded-xl bg-[#174B35] hover:bg-[#103A29] text-white text-xs sm:text-sm font-bold shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Lock className="w-4 h-4" />
            <span>{updatingPassword ? "Updating..." : "Update Password"}</span>
          </button>
        </form>
      </div>

      {/* Unattended Auto-Approval Bot Card */}
      <div className={`rounded-3xl border p-6 shadow-2xs transition-colors ${botOn ? "bg-emerald-50/50 border-emerald-300" : "bg-white border-gray-200/90"}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${botOn ? "bg-[#174B35] text-white" : "bg-gray-100 text-gray-600"}`}>
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h4 className="text-sm sm:text-base font-black text-gray-900">
                  Unattended Auto-Approval Bot
                </h4>
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${botOn ? "bg-emerald-600 text-white" : "bg-gray-200 text-gray-700"}`}>
                  {botOn ? "ON · Auto Mode" : "OFF · Manual Mode"}
                </span>
              </div>
              <p className="text-xs text-gray-600 mt-1 max-w-2xl leading-relaxed">
                When <strong>ON</strong>, the Bot automatically inspects every Seller/Buyer onboarding application and submitted Product and marks them as <strong>Auto-Approved</strong>. Turn <strong>OFF</strong> for manual Admin approval.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              disabled={togglingBot}
              onClick={handleToggleBot}
              aria-pressed={botOn}
              className={`relative inline-flex h-8 w-16 items-center rounded-full transition-colors cursor-pointer ${botOn ? "bg-[#174B35]" : "bg-gray-300"} disabled:opacity-60`}
            >
              <span
                className={`inline-block h-6 w-6 transform rounded-full bg-white shadow transition-transform ${botOn ? "translate-x-9" : "translate-x-1"}`}
              />
            </button>
          </div>
        </div>

        {/* Bot Audit Logs */}
        {botLogs.length > 0 && (
          <div className="mt-5 pt-4 border-t border-gray-200/80">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-gray-600 mb-2.5">
              Recent Unattended Bot Verification Logs ({botLogs.length})
            </div>
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {botLogs.slice(0, 12).map((log) => (
                <div
                  key={log.id}
                  className="flex items-start justify-between gap-3 p-2.5 rounded-xl bg-white border border-gray-200/80 text-xs"
                >
                  <div className="flex items-start gap-2 min-w-0">
                    {log.decision === "APPROVED" ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    ) : log.decision === "REJECTED" ? (
                      <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <div className="font-bold text-gray-900 truncate">
                        [{log.entityType}] {log.entityName || log.entityId} —{" "}
                        <span className={log.decision === "APPROVED" ? "text-emerald-700" : log.decision === "REJECTED" ? "text-rose-700" : "text-amber-700"}>
                          {log.decision}
                        </span>
                      </div>
                      <div className="text-[11px] text-gray-500 mt-0.5">{log.reason}</div>
                    </div>
                  </div>
                  <span className="text-[10px] text-gray-400 whitespace-nowrap shrink-0">
                    {log.createdAt ? new Date(log.createdAt).toLocaleString() : ""}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <form onSubmit={handleSave} className="bg-white rounded-3xl border border-gray-200/90 shadow-2xs p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-xs">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-700 mb-1.5">
              Platform Trading Title
            </label>
            <input
              type="text"
              value={settings.platformName}
              onChange={(e) => setSettings({ ...settings, platformName: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-xs font-semibold text-gray-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#174B35]/20 focus:border-[#174B35]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-700 mb-1.5">
              Regional Operating State
            </label>
            <input
              type="text"
              value={settings.operatingState}
              disabled
              className="w-full px-3.5 py-2.5 rounded-xl bg-gray-100 border border-gray-200 text-xs font-semibold text-gray-500 cursor-not-allowed"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-700 mb-1.5">
              Helpdesk Email
            </label>
            <input
              type="email"
              value={settings.supportEmail}
              onChange={(e) => setSettings({ ...settings, supportEmail: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-xs font-semibold text-gray-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#174B35]/20 focus:border-[#174B35]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-700 mb-1.5">
              Farmer Helpline Phone
            </label>
            <input
              type="text"
              value={settings.supportPhone}
              onChange={(e) => setSettings({ ...settings, supportPhone: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-xs font-semibold text-gray-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#174B35]/20 focus:border-[#174B35]"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-2">
            <input
              type="checkbox"
              id="requirePatta"
              checked={settings.requirePattaVerification}
              onChange={(e) => setSettings({ ...settings, requirePattaVerification: e.target.checked })}
              className="rounded text-[#174B35] focus:ring-[#174B35] cursor-pointer mt-0.5 sm:mt-0 shrink-0"
            />
            <label htmlFor="requirePatta" className="text-xs font-bold text-gray-700 cursor-pointer leading-snug">
              Enforce mandatory Patta / Chitta document review before cultivator activation
            </label>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full sm:w-auto justify-center px-5 py-2.5 rounded-xl bg-[#174B35] hover:bg-[#103A29] text-white text-xs font-bold shadow-xs transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shrink-0"
          >
            <Check className="w-4 h-4" />
            <span>{saving ? "Saving..." : "Save Settings"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
