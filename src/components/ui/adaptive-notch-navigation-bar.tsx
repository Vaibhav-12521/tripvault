"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";

import { LayoutGroup, motion } from "framer-motion";

import { Check, ChevronDown, ChevronUp } from "lucide-react";

import type {
  ButtonHTMLAttributes,
  ComponentType,
  HTMLAttributes,
  KeyboardEvent,
  MouseEvent,
  ReactNode,
} from "react";
import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

import { bend, LiquidGlass, type GlassShape } from "@/components/ui/liquid-glass";

export type NotchPosition = "top" | "bottom";

export interface NotchItemData {
  id: string;
  label: string;
  icon?: LucideIcon | ComponentType<{ className?: string }>;
  badge?: string;
  disabled?: boolean;
}

const NOTCH_ROUND = 22;
const NOTCH_FLARE = 16;

/** The whole frame with its notches as one piece of glass, so there are no joins between them. */
const frameShape: GlassShape = (box, layer) => {
  const root = layer.parentElement!;
  const panel = root.querySelector("[data-panel]")!.getBoundingClientRect();
  const framed = panel.left > box.left;
  // With no frame (phones) the opening runs just past the screen, so no edge light shows there.
  const gap = framed ? panel.left - box.left : -3;
  const round = framed ? 18 : 0;
  const W = box.width;
  const H = box.height;
  const [x0, x1, y0, y1] = [gap, W - gap, gap, H - gap];
  const bottom = layer.dataset.position === "bottom";
  const notches = [...root.querySelectorAll("[data-notch]")]
    .map((e) => e.getBoundingClientRect())
    .filter((n) => n.width)
    .map((n) => ({
      l: n.left - box.left,
      r: n.right - box.left,
      h: bottom ? box.bottom - n.top : n.bottom - box.top,
    }))
    .sort((a, b) => a.l - b.l);

  let at = [0, 0];
  let d = "";
  // Drawn for the top, then turned over for the bottom.
  const Y = (y: number) => (bottom ? H - y : y);
  const go = (x: number, y: number) => { d += `${d ? "L" : "M"}${x} ${Y(y)}`; at = [x, y]; };
  const turn = (cx: number, cy: number, x: number, y: number) => { d += bend(at[0], Y(at[1]), cx, Y(cy), x, Y(y)); at = [x, y]; };

  const first = notches[0];
  const last = notches.at(-1);
  const leftTop = first && first.l <= x0 + 1 ? first.h : y0;
  const rightTop = last && last.r >= x1 - 1 ? last.h : y0;
  go(x0, leftTop + round);
  turn(x0, leftTop, x0 + round, leftTop);
  for (const n of notches) {
    if (n.l > x0 + 1) {
      go(n.l - NOTCH_FLARE, y0);
      turn(n.l, y0, n.l, y0 + NOTCH_FLARE);
      go(n.l, n.h - NOTCH_ROUND);
      turn(n.l, n.h, n.l + NOTCH_ROUND, n.h);
    }
    if (n.r < x1 - 1) {
      go(n.r - NOTCH_ROUND, n.h);
      turn(n.r, n.h, n.r, n.h - NOTCH_ROUND);
      go(n.r, y0 + NOTCH_FLARE);
      turn(n.r, y0, n.r + NOTCH_FLARE, y0);
    }
  }
  go(x1 - round, rightTop);
  turn(x1, rightTop, x1, rightTop + round);
  go(x1, y1 - round);
  turn(x1, y1, x1 - round, y1);
  go(x0 + round, y1);
  turn(x0, y1, x0, y1 - round);
  return `M-40 -40H${W + 40}V${H + 40}H-40Z${d}Z`;
};

export interface NotchItemProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "id" | "onSelect"> {
  id: string;
  label: string;
  isActive: boolean;
  icon?: LucideIcon | ComponentType<{ className?: string }>;
  badge?: string;
  disabled?: boolean;
  onSelect: (id: string) => void;
}

export const NotchItem = forwardRef<HTMLButtonElement, NotchItemProps>(
  (
    {
      id,
      label,
      isActive,
      icon: Icon,
      badge,
      disabled,
      className,
      onClick,
      onSelect,
      ...props
    },
    ref
  ) => {
    const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
      if (disabled) {
        event.preventDefault();
        return;
      }

      onSelect(id);
      onClick?.(event);
    };

    const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        if (!disabled) {
          onSelect(id);
        }
      }
    };

    return (
      <button
        ref={ref}
        type="button"
        role="tab"
        aria-selected={isActive}
        aria-disabled={disabled}
        disabled={disabled}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        className={cn(
          "relative flex h-9 cursor-pointer items-center gap-2 rounded-full px-3.5 text-sm font-medium transition-colors outline-none select-none",
          "focus-visible:ring-2 dark:focus-visible:ring-zinc-400 focus-visible:ring-offset-1 focus-visible:ring-zinc-500",
          isActive
            ? "font-semibold dark:text-zinc-50 text-zinc-950"
            : "dark:text-zinc-200 dark:hover:text-white text-zinc-700 hover:text-zinc-900",
          disabled && "cursor-not-allowed pointer-events-none opacity-40",
          className
        )}
        {...props}
      >
        {isActive && (
          <motion.span
            layoutId="notch-active-pill"
            className="absolute inset-0 glass-drop rounded-full"
            transition={{
              type: "spring",
              stiffness: 400,
              damping: 30,
            }}
          />
        )}

        <span className="relative z-10 flex items-center gap-2">
          {Icon && (
            <Icon
              className={cn(
                "size-4 shrink-0 transition-colors",
                isActive
                  ? "dark:text-zinc-50 text-zinc-950"
                  : "dark:text-zinc-200 dark:group-hover:text-white text-zinc-700 group-hover:text-zinc-900"
              )}
            />
          )}

          <span className="leading-none">{label}</span>

          {badge && (
            <span className="rounded-full dark:bg-zinc-800 px-1.5 py-0.5 text-[10px] font-bold tracking-tight uppercase dark:text-zinc-300 bg-zinc-300 text-zinc-800">
              {badge}
            </span>
          )}
        </span>
      </button>
    );
  }
);

NotchItem.displayName = "NotchItem";

interface NotchDropdownItemProps {
  item: NotchItemData;
  isSelected: boolean;
  onSelect: (id: string) => void;
}

function NotchDropdownItem({
  item,
  isSelected,
  onSelect,
}: NotchDropdownItemProps) {
  const Icon = item.icon;

  const handleClick = () => {
    onSelect(item.id);
  };

  return (
    <button
      type="button"
      role="option"
      aria-selected={isSelected}
      disabled={item.disabled}
      onClick={handleClick}
      className={cn(
        "flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-left text-sm outline-none transition-colors select-none",
        "focus-visible:ring-2 dark:focus-visible:ring-zinc-400 focus-visible:ring-zinc-500",
        isSelected
          ? "glass-drop font-semibold dark:text-zinc-50 text-zinc-950"
          : "dark:text-zinc-200 dark:hover:bg-zinc-900 dark:hover:text-white dark:active:bg-zinc-800 text-zinc-700 hover:bg-zinc-300/60 hover:text-zinc-950 active:bg-zinc-300",
        item.disabled && "cursor-not-allowed pointer-events-none opacity-40"
      )}
    >
      <div className="flex items-center gap-2.5">
        {Icon && (
          <Icon
            className={cn(
              "size-4 shrink-0",
              isSelected
                ? "dark:text-zinc-50 text-zinc-950"
                : "dark:text-zinc-200 text-zinc-700"
            )}
          />
        )}

        <span>{item.label}</span>
      </div>

      {isSelected && (
        <Check className="size-3.5 dark:text-zinc-50 text-zinc-950" />
      )}
    </button>
  );
}

export interface NotchNavProps extends HTMLAttributes<HTMLDivElement> {
  items: NotchItemData[];
  activeId?: string;
  defaultActiveId?: string;
  position?: NotchPosition;
  logo?: ReactNode;
  rightContent?: ReactNode;
  showLogo?: boolean;
  showRightContent?: boolean;
  children?: ReactNode;
  onActiveChange?: (id: string) => void;
}

export function NotchNav({
  items,
  activeId: controlledActiveId,
  defaultActiveId,
  position = "top",
  logo,
  rightContent,
  showLogo = true,
  showRightContent = true,
  children,
  onActiveChange,
  className,
  ...props
}: NotchNavProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const layoutGroupId = useId();

  const [internalActiveId, setInternalActiveId] = useState<string>(
    defaultActiveId || items[0]?.id || ""
  );

  const [isDropdownOpen, setIsDropdownOpen] = useState<boolean>(false);

  const isBottom = position === "bottom";

  const activeId =
    controlledActiveId !== undefined
      ? controlledActiveId
      : internalActiveId;

  const activeIndex = useMemo(() => {
    const index = items.findIndex((item) => item.id === activeId);
    return index >= 0 ? index : 0;
  }, [items, activeId]);

  const activeItem = items[activeIndex] || items[0];

  const handleSelect = useCallback(
    (id: string) => {
      if (controlledActiveId === undefined) {
        setInternalActiveId(id);
      }
      setIsDropdownOpen(false);
      onActiveChange?.(id);
    },
    [controlledActiveId, onActiveChange]
  );

  const handleToggleDropdown = useCallback(() => {
    setIsDropdownOpen((prev) => !prev);
  }, []);

  const handleCloseDropdown = useCallback(() => {
    setIsDropdownOpen(false);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: globalThis.MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsDropdownOpen(false);
      }
    };

    if (isDropdownOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isDropdownOpen]);

  return (
    <div
      className={cn(
        "fixed inset-0 h-screen w-screen overflow-hidden scene p-0 md:p-2 transition-colors duration-200",
        className
      )}
      {...props}
    >
      <LiquidGlass shape={frameShape} watch="[data-notch]" data-position={position} className="z-45" />

      <div data-panel className="relative flex h-full w-full flex-col rounded-none md:rounded-2xl text-foreground antialiased transition-colors duration-200">
        <div
          aria-hidden="true"
          onClick={handleCloseDropdown}
          className={cn(
            "absolute inset-0 z-40 rounded-none md:rounded-2xl transition-opacity duration-200 ease-out xl:hidden",
            isDropdownOpen
              ? "pointer-events-auto bg-black/20 backdrop-blur-[2px] opacity-100 dark:bg-black/40"
              : "pointer-events-none opacity-0"
          )}
        />

        {/* 1. Desktop Left Logo Notch */}
        {showLogo && logo && (
          <aside
            aria-label="Brand logo notch"
            data-notch
            className={cn(
              "hidden xl:flex absolute left-0 z-50 h-10 px-5 select-none transition-colors duration-200 text-zinc-950 dark:text-zinc-50",
              isBottom
                ? "bottom-0 rounded-tr-[24px] md:items-end"
                : "top-0 rounded-br-[24px] md:items-baseline"
            )}
          >
            <div className="flex items-center dark:text-zinc-50 text-zinc-950">
              {logo}
            </div>

          </aside>
        )}

        {/* 2. Desktop Center Menu Notch */}
        <header
          role="tablist"
            data-notch
          aria-orientation="horizontal"
          className={cn(
            "hidden xl:flex absolute left-1/2 -translate-x-1/2 z-50 h-11 px-4 text-zinc-950 dark:text-zinc-50 select-none transition-colors duration-200",
            isBottom
              ? "bottom-0 rounded-t-[24px] md:items-end"
              : "top-0 rounded-b-[24px] md:items-start"
          )}
        >

          <LayoutGroup id={layoutGroupId}>
            <div className="flex items-center gap-1">
              {items.map((item) => (
                <NotchItem
                  key={item.id}
                  id={item.id}
                  label={item.label}
                  icon={item.icon}
                  badge={item.badge}
                  disabled={item.disabled}
                  isActive={item.id === activeId}
                  onSelect={handleSelect}
                />
              ))}
            </div>
          </LayoutGroup>
        </header>

        {/* 3. Desktop Right Action Notch */}
        {showRightContent && rightContent && (
          <aside
            aria-label="User actions notch"
            data-notch
            className={cn(
              "hidden xl:flex absolute right-0 z-50 h-10 px-5 select-none transition-colors duration-200 text-zinc-950 dark:text-zinc-50",
              isBottom
                ? "bottom-0 rounded-tl-[24px] md:items-end"
                : "top-0 rounded-bl-[24px] md:items-start"
            )}
          >

            <div className="flex items-center dark:text-zinc-50 text-zinc-950">
              {rightContent}
            </div>
          </aside>
        )}

        {/* ========================================================================= */}
        {/* TABLET & MOBILE VIEW (< 1280px): SINGLE COMPACT NOTCH ISLAND              */}
        {/* ========================================================================= */}
        <div
          ref={containerRef}
          data-notch
          className={cn(
            "xl:hidden absolute z-50 flex flex-col text-zinc-950 dark:text-zinc-50 select-none transition-colors duration-200",
            "w-auto left-1/2 -translate-x-1/2 px-4",
            isBottom
              ? "bottom-0 rounded-t-[24px]"
              : "top-0 rounded-b-[24px]"
          )}
        >

          {/* Unified Horizontal Bar */}
          <div
            className={cn(
              "w-auto xl:w-max lg:w-full flex h-10 sm:h-10 items-center justify-between gap-3 sm:gap-5",
              isBottom ? "sm:items-baseline md:items-end" : "sm:items-baseline md:items-start"
            )}
          >
            {/* Left Logo Slot */}
            {showLogo && logo && (
              <div className="flex shrink-0 items-center dark:text-zinc-50 text-zinc-950">
                {logo}
              </div>
            )}

            {/* Center Dropdown Page Trigger */}
            <button
              type="button"
              aria-expanded={isDropdownOpen}
              aria-haspopup="listbox"
              aria-label="Toggle navigation menu"
              onClick={handleToggleDropdown}
              className="group flex h-8 sm:h-8.5 w-full cursor-pointer items-center justify-center gap-1.5 rounded-full px-2.5 py-2.5 sm:p-2.5 text-xs sm:text-sm font-semibold dark:text-zinc-50 outline-none transition-colors dark:sm:hover:bg-zinc-800/60 focus-visible:ring-2 dark:focus-visible:ring-zinc-400 text-zinc-950 sm:hover:bg-zinc-300/60 focus-visible:ring-zinc-500"
            >
              {activeItem?.icon && (
                <activeItem.icon className="size-3.5 sm:size-4 shrink-0 dark:text-zinc-200 text-zinc-700" />
              )}

              <span className="leading-none">{activeItem?.label}</span>

              {isBottom ? (
                <ChevronUp
                  className={cn(
                    "size-3.5 dark:text-zinc-200 transition-transform duration-200 text-zinc-700",
                    isDropdownOpen && "rotate-180"
                  )}
                />
              ) : (
                <ChevronDown
                  className={cn(
                    "size-3.5 dark:text-zinc-200 transition-transform duration-200 text-zinc-700",
                    isDropdownOpen && "rotate-180"
                  )}
                />
              )}
            </button>

            {/* Right Action Slot */}
            {showRightContent && rightContent && (
              <div className="flex shrink-0 items-center justify-end dark:text-zinc-50 text-zinc-950 w-max">
                {rightContent}
              </div>
            )}
          </div>

          {/* Expandable Dropdown Drawer */}
          <div
            role="listbox"
            aria-label="Navigation options"
            className={cn(
              "grid transition-[grid-template-rows,opacity] duration-200 ease-out w-full",
              isDropdownOpen
                ? "grid-rows-[1fr] opacity-100"
                : "grid-rows-[0fr] opacity-0 pointer-events-none"
            )}
          >
            <div className="overflow-hidden">
              <div
                className={cn(
                  "flex w-full flex-col gap-0.5 px-0.5",
                  isBottom ? "pb-2 pt-1.5" : "pt-1.5 pb-2.5"
                )}
              >
                {items.map((item) => (
                  <NotchDropdownItem
                    key={item.id}
                    item={item}
                    isSelected={item.id === activeId}
                    onSelect={handleSelect}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Scrollable Content Viewport */}
        <div
          className={cn(
            "relative w-full h-full overflow-y-auto overflow-x-hidden overscroll-contain [scrollbar-gutter:stable] rounded-none md:rounded-2xl px-3 sm:px-4 md:px-6",
            isBottom ? "pt-3 pb-17.5" : "pt-17.5 pb-12"
          )}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
