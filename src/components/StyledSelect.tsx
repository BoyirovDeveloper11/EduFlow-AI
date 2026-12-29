import React, {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search } from 'lucide-react';
import { useLocale } from '../i18n';

export interface StyledSelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface StyledSelectProps {
  value: string;
  options: StyledSelectOption[];
  onChange: (value: string) => void;
  className?: string;
  id?: string;
  ariaLabel: string;
  required?: boolean;
  disabled?: boolean;
  searchable?: boolean;
  placeholder?: string;
  menuMaxHeight?: number;
}

interface MenuPosition {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
  listMaxHeight: number;
  placement: 'top' | 'bottom';
}

function filteredOptionsForKeyboard(options: StyledSelectOption[], query: string) {
  const normalized = query.trim().toLocaleLowerCase();
  return (normalized ? options.filter((option) => option.label.toLocaleLowerCase().includes(normalized)) : options)
    .filter((option) => !option.disabled);
}

/**
 * A theme-aware, keyboard-friendly select. Its menu is rendered in document.body
 * so ancestor overflow, clipping, and stacking contexts cannot cut it off.
 */
export const StyledSelect: React.FC<StyledSelectProps> = ({
  value,
  options,
  onChange,
  className = '',
  id,
  ariaLabel,
  required = false,
  disabled = false,
  searchable = false,
  placeholder = 'Tanlang',
  menuMaxHeight = 240,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [menuPosition, setMenuPosition] = useState<MenuPosition | null>(null);
  const { t } = useLocale();

  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listId = useId();

  const translatedOptions = useMemo(
    () => options.map((option) => ({ ...option, label: t(option.label) })),
    [options, t],
  );
  const selected = translatedOptions.find((option) => option.value === value);
  const enabledOptions = filteredOptionsForKeyboard(translatedOptions, query);
  const effectivePlaceholder = t(placeholder);
  const filteredOptions = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    return normalized
      ? translatedOptions.filter((option) => option.label.toLocaleLowerCase().includes(normalized))
      : translatedOptions;
  }, [translatedOptions, query]);

  // Position the menu against the trigger in viewport coordinates. Recompute on
  // every ancestor scroll, viewport resize, or option-count change.
  useLayoutEffect(() => {
    if (!open) {
      setMenuPosition(null);
      return;
    }

    const updatePosition = () => {
      const trigger = triggerRef.current;
      if (!trigger) return;

      const rect = trigger.getBoundingClientRect();
      const viewportWidth = document.documentElement.clientWidth || window.innerWidth;
      const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
      const margin = 8;
      const gap = 6;
      const panelChrome = 12 + (searchable ? 48 : 0);
      const rowHeight = 40;
      const estimatedRowsHeight = filteredOptions.length
        ? Math.min(menuMaxHeight, filteredOptions.length * rowHeight)
        : 64;
      const desiredPanelHeight = Math.min(
        viewportHeight - margin * 2,
        Math.max(estimatedRowsHeight + panelChrome, 72),
      );

      const spaceBelow = Math.max(0, viewportHeight - rect.bottom - gap - margin);
      const spaceAbove = Math.max(0, rect.top - gap - margin);
      const openAbove =
        spaceBelow < Math.min(desiredPanelHeight, 176) && spaceAbove > spaceBelow;
      const availableSpace = openAbove ? spaceAbove : spaceBelow;
      const panelMaxHeight = Math.max(48, Math.min(desiredPanelHeight, availableSpace));
      const listMaxHeight = Math.max(32, panelMaxHeight - panelChrome);
      const width = Math.max(120, Math.min(rect.width, viewportWidth - margin * 2));
      const left = Math.max(margin, Math.min(rect.left, viewportWidth - width - margin));
      const unclampedTop = openAbove
        ? rect.top - gap - panelMaxHeight
        : rect.bottom + gap;
      const top = Math.max(
        margin,
        Math.min(unclampedTop, viewportHeight - panelMaxHeight - margin),
      );

      setMenuPosition({
        top,
        left,
        width,
        maxHeight: panelMaxHeight,
        listMaxHeight,
        placement: openAbove ? 'top' : 'bottom',
      });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    // Capture is intentional: it also tracks scrolling inside modal/card panes.
    window.addEventListener('scroll', updatePosition, true);
    window.visualViewport?.addEventListener('resize', updatePosition);
    window.visualViewport?.addEventListener('scroll', updatePosition);

    const resizeObserver = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(updatePosition)
      : null;
    if (triggerRef.current) resizeObserver?.observe(triggerRef.current);

    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      window.visualViewport?.removeEventListener('resize', updatePosition);
      window.visualViewport?.removeEventListener('scroll', updatePosition);
      resizeObserver?.disconnect();
    };
  }, [open, filteredOptions.length, menuMaxHeight, searchable]);

  useEffect(() => {
    if (!open) return;

    const selectedIndex = enabledOptions.findIndex((option) => option.value === value);
    setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0);

    const handlePointer = (event: PointerEvent) => {
      const target = event.target as Node | null;
      const insideTrigger = !!target && !!rootRef.current?.contains(target);
      const insidePanel = !!target && !!panelRef.current?.contains(target);
      if (!insideTrigger && !insidePanel) {
        setOpen(false);
        setQuery('');
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        setQuery('');
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointer);
    document.addEventListener('keydown', handleKey);

    return () => {
      document.removeEventListener('pointerdown', handlePointer);
      document.removeEventListener('keydown', handleKey);
    };
    // active option is initialized when opening; changes while open are handled by the keyboard handlers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open || !searchable || !menuPosition) return;
    const frame = window.requestAnimationFrame(() => searchRef.current?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, [open, searchable, menuPosition]);

  const choose = (option: StyledSelectOption) => {
    if (option.disabled) return;
    onChange(option.value);
    setOpen(false);
    setQuery('');
    triggerRef.current?.focus();
  };

  const menu = open && menuPosition && typeof document !== 'undefined'
    ? createPortal(
        <div
          ref={panelRef}
          className="eduflow-select-panel rounded-xl border p-1.5 shadow-[0_18px_45px_-18px_rgba(15,23,42,0.45)]"
          style={{
            position: 'fixed',
            top: menuPosition.top,
            left: menuPosition.left,
            width: menuPosition.width,
            maxHeight: menuPosition.maxHeight,
            zIndex: 20000,
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            boxSizing: 'border-box',
          }}
          data-placement={menuPosition.placement}
        >
          {searchable && (
            <div className="relative mb-1.5 shrink-0 px-1 pt-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                ref={searchRef}
                type="search"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setActiveIndex(0);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'ArrowDown') {
                    event.preventDefault();
                    listRef.current?.querySelector<HTMLButtonElement>('[data-select-option="0"]')?.focus();
                  }
                }}
                placeholder={t('Qidirish...')}
                className="eduflow-select-search w-full rounded-lg border py-2 pl-8 pr-3 text-xs outline-none focus:border-indigo-400"
              />
            </div>
          )}
          <div
            ref={listRef}
            id={listId}
            role="listbox"
            aria-label={ariaLabel}
            style={{
              maxHeight: menuPosition.listMaxHeight,
              minHeight: 0,
              overflowY: 'auto',
              overscrollBehavior: 'contain',
              scrollbarGutter: 'stable',
            }}
            className="overflow-x-hidden"
          >
            {filteredOptions.length ? (
              filteredOptions.map((option, optionIndex) => {
                const active = option.value === value;
                const keyboardIndex = enabledOptions.findIndex((enabled) => enabled.value === option.value);
                return (
                  <button
                    key={`${option.value}-${optionIndex}`}
                    data-select-option={keyboardIndex}
                    type="button"
                    role="option"
                    aria-selected={active}
                    disabled={option.disabled}
                    tabIndex={enabledOptions[activeIndex]?.value === option.value ? 0 : -1}
                    onFocus={() => setActiveIndex(keyboardIndex)}
                    onKeyDown={(event) => {
                      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                        event.preventDefault();
                        const next = Math.max(
                          0,
                          Math.min(
                            enabledOptions.length - 1,
                            activeIndex + (event.key === 'ArrowDown' ? 1 : -1),
                          ),
                        );
                        setActiveIndex(next);
                        listRef.current
                          ?.querySelector<HTMLButtonElement>(`[data-select-option="${next}"]`)
                          ?.focus();
                      } else if (event.key === 'Enter') {
                        event.preventDefault();
                        choose(option);
                      }
                    }}
                    onClick={() => choose(option)}
                    className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${active ? 'eduflow-select-option-active' : 'eduflow-select-option'}`}
                  >
                    <span className="min-w-0 truncate">{option.label}</span>
                    {active && <Check className="h-3.5 w-3.5 shrink-0 text-indigo-600" />}
                  </button>
                );
              })
            ) : (
              <p className="px-3 py-4 text-center text-xs text-slate-400">
                {t('Mos natija topilmadi')}
              </p>
            )}
          </div>
        </div>,
        document.body,
      )
    : null;

  return (
    <div ref={rootRef} className="eduflow-select-root relative min-w-0">
      <button
        ref={triggerRef}
        type="button"
        id={id}
        role="combobox"
        aria-label={ariaLabel}
        aria-controls={listId}
        aria-expanded={open}
        aria-required={required || undefined}
        aria-haspopup="listbox"
        disabled={disabled}
        onClick={() => {
          setQuery('');
          setOpen((current) => !current);
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            if (!open) {
              setOpen(true);
              return;
            }
            setActiveIndex((index) =>
              Math.max(
                0,
                Math.min(enabledOptions.length - 1, index + (event.key === 'ArrowDown' ? 1 : -1)),
              ),
            );
          } else if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            if (open && enabledOptions[activeIndex]) choose(enabledOptions[activeIndex]);
            else setOpen(true);
          } else if (event.key === 'Escape' && open) {
            event.preventDefault();
            setOpen(false);
            setQuery('');
          }
        }}
        className={`eduflow-select-trigger flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 text-left text-xs font-semibold shadow-sm outline-none transition focus-visible:ring-4 focus-visible:ring-indigo-500/10 disabled:cursor-not-allowed disabled:opacity-55 ${className}`}
      >
        <span className={`min-w-0 truncate ${selected ? '' : 'text-slate-400'}`}>
          {selected?.label ?? effectivePlaceholder}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {menu}
    </div>
  );
};
