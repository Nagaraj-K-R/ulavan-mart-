"use client";

import { useState, useRef, useEffect } from "react";

export default function FormSelect({
  label,
  id,
  name,
  value,
  onChange,
  options = [],
  placeholder = "Select an option",
  required = false,
  error,
  helperText,
  disabled = false,
  className = "",
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [search, setSearch] = useState("");
  const containerRef = useRef(null);

  useEffect(() => {
    if (!mobileOpen) return;
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setMobileOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [mobileOpen]);

  const normalized = options.map((opt) =>
    typeof opt === "string" ? { value: opt, label: opt } : { value: opt.value, label: opt.label }
  );
  const selectedOption = normalized.find((o) => String(o.value) === String(value ?? ""));
  const filtered = normalized.filter((o) =>
    String(o.label || "").toLowerCase().includes(search.trim().toLowerCase())
  );

  const handleMobileSelect = (val) => {
    if (typeof onChange === "function") {
      onChange({ target: { name, id: id || name, value: val } });
    }
    setMobileOpen(false);
    setSearch("");
  };

  return (
    <div ref={containerRef} className={`w-full ${className}`}>
      {label && (
        <label
          htmlFor={id || name}
          className="block text-sm font-semibold text-gray-700 mb-1"
        >
          {label} {required && <span className="text-red-500">*</span>}
        </label>
      )}

      {/* Desktop: Native Select */}
      <div className="relative hidden md:block">
        <select
          id={id || name}
          name={name}
          value={value ?? ""}
          onChange={onChange}
          disabled={disabled}
          className={`w-full px-4 py-2.5 rounded-xl border text-gray-900 text-sm transition-all focus:outline-none focus:ring-2 appearance-none pr-10 ${
            error
              ? "border-red-400 focus:ring-red-400 bg-red-50/20"
              : "border-gray-300 focus:ring-emerald-500 focus:border-transparent bg-white"
          } ${disabled ? "bg-gray-100 text-gray-500 cursor-not-allowed" : ""}`}
        >
          <option value="" disabled>
            {placeholder}
          </option>
          {normalized.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        {/* Custom Dropdown Chevron */}
        <div className="absolute inset-y-0 right-0 pr-3.5 flex items-center pointer-events-none text-gray-400">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </div>

      {/* Mobile: Clean In-Screen Card Dropdown matching img5 */}
      <div className="relative md:hidden">
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            if (!disabled) setMobileOpen((prev) => !prev);
          }}
          className={`w-full min-h-[44px] px-4 py-2.5 rounded-xl border text-left text-sm flex items-center justify-between gap-2 transition-colors ${
            error
              ? "border-red-400 bg-red-50/20"
              : mobileOpen
                ? "border-[#174B35] ring-2 ring-emerald-500/20 bg-white"
                : "border-gray-300 bg-white"
          } ${disabled ? "bg-gray-100 text-gray-500 cursor-not-allowed" : "cursor-pointer"}`}
        >
          <span className={`truncate ${selectedOption ? "text-gray-900 font-medium" : "text-gray-400"}`}>
            {selectedOption ? selectedOption.label : placeholder}
          </span>
          <svg
            className={`w-4 h-4 text-gray-400 shrink-0 transition-transform duration-150 ${mobileOpen ? "rotate-180 text-[#174B35]" : ""}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        {mobileOpen && (
          <div className="mt-2 bg-white border border-gray-200 rounded-2xl shadow-lg p-3 space-y-2 z-30 relative">
            {normalized.length > 6 && (
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Search ${String(label || "options").toLowerCase()}...`}
                className="w-full px-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-[#174B35]"
              />
            )}
            <div className="max-h-56 overflow-y-auto divide-y divide-gray-100">
              {filtered.length === 0 ? (
                <div className="py-4 text-center text-xs text-gray-400">No matching options</div>
              ) : (
                filtered.map((opt) => {
                  const isSelected = String(opt.value) === String(value ?? "");
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => handleMobileSelect(opt.value)}
                      className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-left text-sm transition-colors cursor-pointer ${
                        isSelected
                          ? "bg-emerald-50/90 text-[#174B35]"
                          : "hover:bg-emerald-50/50 text-gray-800"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                            isSelected ? "border-[#174B35] bg-[#174B35]" : "border-gray-300 bg-white"
                          }`}
                        >
                          {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                        </span>
                        <span className={`truncate ${isSelected ? "font-bold" : "font-medium"}`}>
                          {opt.label}
                        </span>
                      </div>
                      {isSelected && (
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#174B35] bg-[#E8F0E3] px-2 py-0.5 rounded-full shrink-0">
                          Selected
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
            <div className="flex justify-end pt-1 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="px-4 py-1.5 rounded-full bg-[#174B35] text-white text-xs font-bold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>

      {error ? (
        <p className="text-xs text-red-600 mt-1 font-medium">
          {error}
        </p>
      ) : helperText ? (
        <p className="text-xs text-gray-500 mt-1">{helperText}</p>
      ) : null}
    </div>
  );
}

