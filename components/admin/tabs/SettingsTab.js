"use client";

import React, { useState, useEffect } from "react";
import { Settings, Bot, Play, CheckCircle2, XCircle, AlertCircle, Check } from "lucide-react";

export default function SettingsTab({ onNotify }) {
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
  const [runningBot, setRunningBot] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/v1/admin/settings", { cache: "no-store" });
        const json = await res.json().catch(() => null);
        if (!cancelled && json?.success && json.settings) {
          setSettings((prev) => ({ ...prev, ...json.settings }));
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
    const nextVal = !settings.autoApprovalBotEnabled;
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
      if (Array.isArray(json.logs)) setBotLogs(json.logs);
      if (nextVal) {
        const sum = json.botSummary;
        const msg = sum && sum.processed > 0
          ? `Unattended Bot ON · Checked ${sum.processed} pending item(s): ${sum.approved} approved, ${sum.rejected} rejected.`
          : "Unattended Auto-Approval Bot is now ON.";
        onNotify?.(msg);
      } else {
        onNotify?.("Unattended Bot turned OFF · Switched to Manual Admin Approval.");
      }
    } catch (err) {
      onNotify?.(err.message || "Failed to toggle Auto-Approval Bot", "error");
    } finally {
      setTogglingBot(false);
    }
  };

  const handleRunBotNow = async () => {
    setRunningBot(true);
    try {
      const res = await fetch("/api/v1/admin/bot/run", { method: "POST" });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) throw new Error(json?.message || "Failed to run Bot");
      if (Array.isArray(json.logs)) setBotLogs(json.logs);
      const s = json.summary || {};
      onNotify?.(
        `Bot scan complete: ${s.processed || 0} checked (${s.approved || 0} approved, ${s.rejected || 0} rejected, ${s.skipped || 0} skipped).`
      );
    } catch (err) {
      onNotify?.(err.message || "Failed to run Bot", "error");
    } finally {
      setRunningBot(false);
    }
  };

  const botOn = Boolean(settings.autoApprovalBotEnabled);

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      <div className="bg-white p-5 rounded-2xl border border-gray-200/90 shadow-2xs flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-[#174B35] shadow-xs">
            <Settings className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-black text-gray-900">
              Platform Governance &amp; Security Settings
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Control platform verification policies, Unattended Auto-Approval Bot, and administrative access
            </p>
          </div>
        </div>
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
                When <strong>ON</strong>, the Bot automatically inspects every Seller/Buyer onboarding application (Name, Email, Mobile, District, GSTIN &amp; required Supabase documents) and every submitted Product (Images, MOQ, Origin &amp; Description). Complete entries are <strong>Auto-Approved</strong>; incomplete or invalid entries are <strong>Auto-Rejected</strong> with exact reasons. Turn <strong>OFF</strong> for manual Admin approval.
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
            <button
              type="button"
              disabled={runningBot}
              onClick={handleRunBotNow}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-emerald-700/30 bg-white hover:bg-emerald-50 text-[#174B35] text-xs font-bold shadow-2xs cursor-pointer disabled:opacity-60"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{runningBot ? "Scanning..." : "Run Bot Now"}</span>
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

        <div className="pt-4 border-t border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="requirePatta"
              checked={settings.requirePattaVerification}
              onChange={(e) => setSettings({ ...settings, requirePattaVerification: e.target.checked })}
              className="rounded text-[#174B35] focus:ring-[#174B35] cursor-pointer"
            />
            <label htmlFor="requirePatta" className="text-xs font-bold text-gray-700 cursor-pointer">
              Enforce mandatory Patta / Chitta document review before cultivator activation
            </label>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-[#174B35] hover:bg-[#103A29] text-white text-xs font-bold shadow-xs transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Check className="w-4 h-4" />
            <span>{saving ? "Saving..." : "Save Settings"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
