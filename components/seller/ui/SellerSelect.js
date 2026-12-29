"use client";

import React, { useState, useRef, useEffect } from "react";
import { ChevronDown, Check, Lock, PlusCircle } from "lucide-react";

/**
 * Custom viewport-constrained select dropdown for the Seller Portal.
 * Renders an inline listbox strictly constrained to its trigger width so
 * options never overflow past mobile cards or viewport edges.
 */
export default function SellerSelect({
  value = "",
  onChange,
  onLockedClick,
  options = [],
  footerOption = null,
  placeholder = "Select an option",
  disabled = false,
  className = "",
  triggerClassName = "",
  ariaLabel,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  const normalizedOptions = options.map((opt) =>
    typeof opt === "string" ? { value: opt, label: opt } : opt
  );

  const selectedOption = normalizedOptions.find((opt) => opt.value === value);
  const displayLabel = selectedOption ? selectedOption.label : value || placeholder;

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const handleSelect = (opt) => {
    if (disabled) return;
    setIsOpen(false);
    if (opt.locked) {
      if (onLockedClick) {
        onLockedClick(opt);
      }
      return;
    }
    if (onChange) {
      onChange(opt.value);
    }
  };

  return (
    <div ref={containerRef} className={`relative w-full min-w-0 ${className}`}>
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={ariaLabel}
        onClick={() => !disabled && setIsOpen((prev) => !prev)}
        className={`w-full min-w-0 flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs text-left border transition-colors ${
          disabled
            ? "bg-[#F5F7EC] text-[#7A877E] border-[#DDE7CE] cursor-not-allowed"
            : isOpen
            ? "bg-white border-[#2D8A3E] text-[#0B3C26] ring-2 ring-[#C5F340]/50 cursor-pointer"
            : "bg-white border-[#D2DFC0] text-[#0B3C26] hover:border-[#8DC63F] cursor-pointer"
        } ${triggerClassName}`}
      >
        <span
          className={`truncate block flex-1 min-w-0 ${
            !selectedOption && !value ? "text-[#7A877E]" : ""
          }`}
        >
          {displayLabel}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-[#4E6D45] shrink-0 transition-transform duration-150 ${
            isOpen ? "rotate-180 text-[#2D8A3E]" : ""
          }`}
        />
      </button>

      {isOpen && (
        <div className="absolute left-0 right-0 top-full mt-1 z-50 w-full max-w-full bg-white border border-[#DDE7CE] rounded-xl shadow-lg overflow-hidden animate-in fade-in zoom-in-98 duration-100">
          <ul
            role="listbox"
            className="w-full max-w-full py-1 max-h-56 overflow-y-auto overflow-x-hidden"
          >
            {normalizedOptions.length === 0 ? (
              <li className="px-3 py-2 text-xs text-[#7A877E]">
                No options available
              </li>
            ) : (
              normalizedOptions.map((opt) => {
                const isLocked = Boolean(opt.locked);
                const isSelected = !isLocked && opt.value === value;
                return (
                  <li key={opt.value} role="option" aria-selected={isSelected}>
                    <button
                      type="button"
                      onClick={() => handleSelect(opt)}
                      className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer whitespace-normal break-words ${
                        isLocked
                          ? "text-[#7A877E] hover:bg-[#F5F7EC]"
                          : isSelected
                          ? "bg-[#ECF9C4] text-[#0B3C26] font-bold"
                          : "text-[#0B3C26] hover:bg-[#F5F7EC]"
                      }`}
                    >
                      <span className="flex-1 min-w-0">{opt.label}</span>
                      {isLocked ? (
                        <Lock
                          className="w-3.5 h-3.5 text-[#8A948D] shrink-0"
                          aria-hidden="true"
                        />
                      ) : isSelected ? (
                        <Check className="w-3.5 h-3.5 text-[#2D8A3E] shrink-0" />
                      ) : null}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
          {footerOption && (
            <div className="border-t border-[#DCE8D0] bg-[#F4FBEF] p-1">
              <button
                type="button"
                onClick={() => handleSelect({ ...footerOption, locked: true })}
                className="w-full text-left px-2.5 py-2 rounded-lg text-xs font-bold text-[#174B35] hover:bg-[#E7F6D5] flex items-center justify-between gap-2 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-1.5 min-w-0">
                  <PlusCircle className="w-3.5 h-3.5 text-[#2D8A3E] shrink-0" />
                  <span className="truncate">{footerOption.label}</span>
                </span>
                {footerOption.badge && (
                  <span className="text-[10px] font-semibold text-[#2D6A35] bg-white border border-[#CFE4BD] px-1.5 py-0.5 rounded-full shrink-0">
                    {footerOption.badge}
                  </span>
                )}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
