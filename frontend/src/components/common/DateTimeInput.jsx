import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { IconCalendar, IconChevronLeft, IconChevronRight, IconClock } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import {
  formatToDateTimeLocal,
  getCalendarGrid,
  isSameDay,
  isToday,
  monthNames,
  padZero,
  parseDateTimeString,
  weekdayHeaders,
} from '@/components/common/DateTimeInput.utils';

// textOf 展示 value 的文本形式，无法解析时原样返回。
function textOf(value) {
  if (!value) return '';
  const parsed = parseDateTimeString(value);
  return parsed ? formatToDateTimeLocal(parsed).replace('T', ' ') : value;
}

function DateTimeInput({
  value,
  onChange,
  name,
  id: externalId,
  label,
  placeholder,
  disabled = false,
  error,
  size = 'md',
  fullWidth = true,
  className = '',
  ...rest
}) {
  const { t, i18n } = useTranslation();
  const monthLabels = useMemo(() => monthNames(i18n.language), [i18n.language]);
  const weekdayLabels = useMemo(() => weekdayHeaders(i18n.language), [i18n.language]);
  const generatedId = useId();
  const id = externalId || generatedId;
  const errorId = `${id}-error`;
  const containerRef = useRef(null);
  const inputRef = useRef(null);
  const hourListRef = useRef(null);
  const minuteListRef = useRef(null);

  const selectedDate = useMemo(() => parseDateTimeString(value), [value]);

  // The typed text and the browsed month belong to the value they were made
  // for, so a new value replaces them before the render is committed.
  const [input, setInput] = useState(() => ({ value, text: textOf(value) }));
  if (input.value !== value) setInput({ value, text: textOf(value) });
  const inputText = input.text;
  const setInputText = (text) => setInput((previous) => ({ ...previous, text }));
  const [isOpen, setIsOpen] = useState(false);
  const [view, setView] = useState(() => {
    const now = new Date();
    return { date: null, year: now.getFullYear(), month: now.getMonth() };
  });
  if (view.date !== selectedDate) {
    setView({
      date: selectedDate,
      year: selectedDate ? selectedDate.getFullYear() : view.year,
      month: selectedDate ? selectedDate.getMonth() : view.month,
    });
  }
  const { year: viewYear, month: viewMonth } = view;

  const selectedHour = selectedDate ? selectedDate.getHours() : null;
  const selectedMinute = selectedDate ? selectedDate.getMinutes() : null;
  const calendarGrid = useMemo(() => getCalendarGrid(viewYear, viewMonth), [viewYear, viewMonth]);

  // Scroll active time items into view when panel opens
  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        [hourListRef, minuteListRef].forEach((ref) => {
          const active = ref.current?.querySelector('[data-active="true"]');
          if (active) {
            active.scrollIntoView({ block: 'center', behavior: 'instant' });
          }
        });
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  const emitChange = useCallback(
    (dateTimeLocalValue) => {
      if (onChange) {
        onChange({ target: { name, value: dateTimeLocalValue } });
      }
    },
    [onChange, name]
  );

  // Click outside to close; Escape is handled locally before it reaches a parent modal.
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const commitInput = useCallback(() => {
    const trimmed = inputText.trim();
    if (!trimmed) {
      emitChange('');
      return;
    }
    const parsed = parseDateTimeString(trimmed);
    if (parsed) {
      const formatted = formatToDateTimeLocal(parsed);
      emitChange(formatted);
      setInputText(formatted.replace('T', ' '));
    }
    // Invalid input: keep text as-is, don't emit
  }, [inputText, emitChange]);

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commitInput();
    }
  };

  const handleDayClick = (cell) => {
    const hour = selectedHour ?? new Date().getHours();
    const minute = selectedMinute ?? 0;
    const date = new Date(cell.year, cell.month, cell.day, hour, minute);
    const formatted = formatToDateTimeLocal(date);
    emitChange(formatted);
    setInputText(formatted.replace('T', ' '));
  };

  const handleHourClick = (hour) => {
    if (!selectedDate) return;
    const date = new Date(selectedDate);
    date.setHours(hour);
    const formatted = formatToDateTimeLocal(date);
    emitChange(formatted);
    setInputText(formatted.replace('T', ' '));
  };

  const handleMinuteClick = (minute) => {
    if (!selectedDate) return;
    const date = new Date(selectedDate);
    date.setMinutes(minute);
    const formatted = formatToDateTimeLocal(date);
    emitChange(formatted);
    setInputText(formatted.replace('T', ' '));
  };

  const handleNow = () => {
    const now = new Date();
    now.setSeconds(0, 0);
    const formatted = formatToDateTimeLocal(now);
    emitChange(formatted);
    setInputText(formatted.replace('T', ' '));
    setView((previous) => ({ ...previous, year: now.getFullYear(), month: now.getMonth() }));
  };

  const prevMonth = () =>
    setView((previous) =>
      previous.month === 0
        ? { ...previous, year: previous.year - 1, month: 11 }
        : { ...previous, month: previous.month - 1 }
    );

  const nextMonth = () =>
    setView((previous) =>
      previous.month === 11
        ? { ...previous, year: previous.year + 1, month: 0 }
        : { ...previous, month: previous.month + 1 }
    );

  const sizes = {
    sm: 'h-8 text-sm',
    md: 'h-10',
    lg: 'h-12 text-base',
  };

  const inputClasses = `
    bg-neutral-800/60 border rounded-md text-neutral-50 placeholder-neutral-500
    focus:outline-none transition-all duration-200 font-mono
    ${sizes[size] || sizes.md}
    pl-10 pr-10
    ${fullWidth ? 'w-full' : ''}
    ${error ? 'border-red-400 focus:border-red-400 focus:shadow-error' : 'border-neutral-600/60 focus:border-geek-400 focus:shadow-focus'}
    ${disabled ? 'opacity-50 cursor-not-allowed bg-neutral-800/30' : ''}
    ${className}
  `
    .trim()
    .replace(/\s+/g, ' ');

  return (
    <div
      ref={containerRef}
      className={fullWidth ? 'w-full' : 'inline-block'}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && isOpen) {
          event.preventDefault();
          event.stopPropagation();
          setIsOpen(false);
          inputRef.current?.focus();
        }
      }}
    >
      {label && (
        <label htmlFor={id} className="block text-sm text-neutral-300 mb-1">
          {label}
        </label>
      )}
      <div className="relative">
        <div className="absolute left-3 top-1/2 transform -translate-y-1/2 text-neutral-400 pointer-events-none">
          <IconCalendar size={18} />
        </div>

        <input
          ref={inputRef}
          id={id}
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          onBlur={commitInput}
          onKeyDown={handleKeyDown}
          placeholder={placeholder || t('common.dateTimeInput.placeholder')}
          disabled={disabled}
          className={inputClasses}
          {...rest}
          aria-invalid={error ? 'true' : rest['aria-invalid']}
          aria-describedby={[rest['aria-describedby'], error ? errorId : null].filter(Boolean).join(' ') || undefined}
        />

        <button
          type="button"
          disabled={disabled}
          aria-label={label || rest['aria-label'] || t('common.dateTimeInput.time')}
          aria-expanded={isOpen}
          aria-controls={isOpen ? `${id}-calendar` : undefined}
          className="absolute right-3 top-1/2 transform -translate-y-1/2 text-neutral-400 cursor-pointer hover:text-geek-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-geek-400/70 disabled:cursor-not-allowed"
          onClick={() => {
            if (!disabled) setIsOpen((v) => !v);
          }}
        >
          <IconClock size={18} />
        </button>
      </div>

      {error && (
        <div id={errorId} role="alert" className="mt-1 text-sm text-red-400">
          {error}
        </div>
      )}

      <AnimatePresence>
        {isOpen && (
          <motion.div
            id={`${id}-calendar`}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15 }}
            className="absolute z-50 mt-1 w-[320px] bg-neutral-900 border border-neutral-600 rounded-md shadow-lg overflow-hidden"
          >
            <div className="flex items-center justify-between px-3 py-2 border-b border-neutral-700">
              <button
                type="button"
                onClick={prevMonth}
                className="p-1 rounded hover:bg-neutral-700/80 text-neutral-400 hover:text-neutral-200 transition-colors"
              >
                <IconChevronLeft size={16} />
              </button>
              <span className="text-sm font-medium text-neutral-200">
                {monthLabels[viewMonth]} {viewYear}
              </span>
              <button
                type="button"
                onClick={nextMonth}
                className="p-1 rounded hover:bg-neutral-700/80 text-neutral-400 hover:text-neutral-200 transition-colors"
              >
                <IconChevronRight size={16} />
              </button>
            </div>

            <div className="grid grid-cols-7 px-3 pt-2">
              {weekdayLabels.map((d) => (
                <div key={d} className="text-center text-xs text-neutral-500 py-1">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 px-3 pb-2">
              {calendarGrid.map((cell, i) => {
                const cellDate = new Date(cell.year, cell.month, cell.day);
                const selected = selectedDate && isSameDay(cellDate, selectedDate);
                const today = isToday(cell);

                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => handleDayClick(cell)}
                    className={`
                      text-center text-sm py-1 rounded transition-colors
                      ${!cell.isCurrentMonth ? 'text-neutral-600' : 'text-neutral-300'}
                      ${selected ? 'bg-geek-400/20 text-geek-300 border border-geek-400/30' : 'border border-transparent'}
                      ${today && !selected ? 'text-geek-400 font-semibold' : ''}
                      hover:bg-neutral-700/80
                    `
                      .trim()
                      .replace(/\s+/g, ' ')}
                  >
                    {cell.day}
                  </button>
                );
              })}
            </div>

            <div className="border-t border-neutral-700 mx-3" />

            <div className="px-3 py-2">
              <div className="text-xs text-neutral-500 mb-1">{t('common.dateTimeInput.time')}</div>
              <div className="flex items-center gap-1">
                <div ref={hourListRef} className="flex-1 max-h-[120px] overflow-y-auto scrollbar-thin">
                  <div className="grid grid-cols-4 gap-0.5">
                    {Array.from({ length: 24 }, (_, i) => i).map((h) => (
                      <button
                        key={h}
                        type="button"
                        data-active={selectedHour === h}
                        onClick={() => handleHourClick(h)}
                        className={`
                          text-xs py-1 rounded text-center transition-colors
                          ${selectedHour === h ? 'bg-geek-400/20 text-geek-300' : 'text-neutral-400 hover:bg-neutral-700/80'}
                          ${!selectedDate ? 'opacity-50 cursor-not-allowed' : ''}
                        `
                          .trim()
                          .replace(/\s+/g, ' ')}
                        disabled={!selectedDate}
                      >
                        {padZero(h)}
                      </button>
                    ))}
                  </div>
                </div>

                <span className="text-neutral-500 text-lg font-mono">:</span>

                <div ref={minuteListRef} className="flex-1 max-h-[120px] overflow-y-auto scrollbar-thin">
                  <div className="grid grid-cols-4 gap-0.5">
                    {Array.from({ length: 60 }, (_, i) => i).map((m) => (
                      <button
                        key={m}
                        type="button"
                        data-active={selectedMinute === m}
                        onClick={() => handleMinuteClick(m)}
                        className={`
                          text-xs py-1 rounded text-center transition-colors
                          ${selectedMinute === m ? 'bg-geek-400/20 text-geek-300' : 'text-neutral-400 hover:bg-neutral-700/80'}
                          ${!selectedDate ? 'opacity-50 cursor-not-allowed' : ''}
                        `
                          .trim()
                          .replace(/\s+/g, ' ')}
                        disabled={!selectedDate}
                      >
                        {padZero(m)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between px-3 py-2 border-t border-neutral-700">
              <button
                type="button"
                onClick={handleNow}
                className="text-xs text-geek-400 hover:text-geek-300 transition-colors"
              >
                {t('common.dateTimeInput.now')}
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="text-xs px-3 py-1 rounded bg-geek-400/20 text-geek-300 hover:bg-geek-400/30 transition-colors"
              >
                {t('common.dateTimeInput.ok')}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default DateTimeInput;
