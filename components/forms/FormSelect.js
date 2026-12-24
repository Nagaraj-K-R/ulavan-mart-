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
  const [isOpen, setIsOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const [search, setSearch] = useState("");
  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const searchInputRef = useRef(null);

  const updatePlacement = () => {
    if (!triggerRef.current || typeof window === "undefined") return;
    const rect = triggerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    setOpenUpward(spaceBelow < 340 && spaceAbove > spaceBelow);
  };

  useEffect(() => {
    if (!isOpen) return;
    updatePlacement();
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
        setSearch("");
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setIsOpen(false);
        setSearch("");
      }
    };
    window.addEventListener("resize", updatePlacement);
    window.addEventListener("scroll", updatePlacement, true);
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("resize", updatePlacement);
      window.removeEventListener("scroll", updatePlacement, true);
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [isOpen]);

  const normalized = options.map((opt) =>
    typeof opt === "string"
      ? { value: opt, label: opt }
      : { value: opt.value, label: opt.label }
  );
  const selectedOption = normalized.find((o) => String(o.value) === String(value ?? ""));
  const filtered = normalized.filter((o) =>
    String(o.label || "").toLowerCase().includes(search.trim().toLowerCase())
  );

  const handleSelect = (val) => {
    if (typeof onChange === "function") {
      onChange({ target: { name, id: id || name, value: val } });
    }
    setIsOpen(false);
    setSearch("");
  };

  return (
    <div ref={containerRef} className={`w-full relative ${className}`}>
      {label && (
        <label
          htmlFor={id || name}
          className="block text-sm font-semibold text-gray-700 mb-1"
        >
          {label} {required && <span className="text-red-500">*</span>}
        </label>
      )}

      {/* Unified Searchable Dropdown Trigger (Desktop & Mobile) */}
      <div className="relative">
        <button
          ref={triggerRef}
          id={id || name}
          name={name}
          type="button"
          disabled={disabled}
          aria-expanded={isOpen}
          aria-haspopup="listbox"
          onClick={() => {
            if (!disabled) {
              if (!isOpen) updatePlacement();
              setIsOpen((prev) => !prev);
              setSearch("");
            }
          }}
          className={`w-full min-h-[44px] px-4 py-2.5 rounded-xl border text-left text-sm flex items-center justify-between gap-2 transition-all focus:outline-none ${
            error
              ? "border-red-400 bg-red-50/20 focus:ring-2 focus:ring-red-400"
              : isOpen
                ? "border-[#174B35] ring-2 ring-emerald-500/20 bg-white"
                : "border-gray-300 bg-white hover:border-emerald-400"
          } ${disabled ? "bg-gray-100 text-gray-500 cursor-not-allowed hover:border-gray-300" : "cursor-pointer"}`}
        >
          <span className={`truncate ${selectedOption ? "text-gray-900 font-medium" : "text-gray-400"}`}>
            {selectedOption ? selectedOption.label : placeholder}
          </span>
          <svg
            className={`w-4 h-4 text-gray-400 shrink-0 transition-transform duration-150 ${isOpen ? "rotate-180 text-[#174B35]" : ""}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        {isOpen && (
          <div
            role="listbox"
            className={`mt-2 md:mt-0 md:absolute md:left-0 md:right-0 ${
              openUpward ? "md:bottom-full md:mb-1.5" : "md:top-full md:mt-1.5"
            } bg-white border border-[#DCE7D5] rounded-2xl shadow-xl p-2.5 space-y-2 z-50`}
          >
            {normalized.length > 6 && (
              <div className="relative">
                <svg
                  className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35m0 0A7.5 7.5 0 1010.5 18a7.5 7.5 0 006.15-3.35z" />
                </svg>
                <input
                  ref={searchInputRef}
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={`Search ${String(label || "options").toLowerCase()}... (${normalized.length})`}
                  className="w-full pl-8 pr-3 py-2 text-xs text-gray-900 bg-[#F7FAF4] border border-[#DCE7D5] rounded-xl focus:outline-none focus:border-[#174B35] focus:bg-white"
                />
              </div>
            )}

            <div className="max-h-60 overflow-y-auto divide-y divide-gray-100/80 pr-0.5">
              {filtered.length === 0 ? (
                <div className="py-5 text-center text-xs text-gray-400">
                  No matching options
                </div>
              ) : (
                filtered.map((opt) => {
                  const isSelected = String(opt.value) === String(value ?? "");
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => handleSelect(opt.value)}
                      className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-left text-sm transition-colors cursor-pointer ${
                        isSelected
                          ? "bg-emerald-50/90 text-[#174B35]"
                          : "hover:bg-[#F4FAF0] text-gray-800"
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

            <div className="flex items-center justify-between pt-1.5 border-t border-gray-100 px-1">
              <span className="text-[11px] font-medium text-gray-400">
                {filtered.length} {filtered.length === 1 ? "option" : "options"}
              </span>
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  setSearch("");
                }}
                className="px-3.5 py-1 rounded-full bg-[#174B35] text-white text-xs font-bold cursor-pointer hover:bg-[#123c2a]"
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
