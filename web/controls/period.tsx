import {
  Button,
  Calendar,
  DateField,
  DatePicker,
  DateRangePicker,
  Disclosure,
  Label,
  RangeCalendar,
  ToggleButton,
  ToggleButtonGroup,
} from "@heroui/react";
import { useEffect, useState, type JSX, type ReactNode } from "react";
import { CalendarDotsIcon } from "@phosphor-icons/react/dist/csr/CalendarDots";
import { parseDate, type CalendarDate } from "@internationalized/date";
import {
  normalizeDateRange,
  QUICK_PERIODS,
  type QuickPeriod,
  type UsageSelection,
} from "../domain/core.ts";

export const PERIOD_LABELS: Record<QuickPeriod, { label: string; compact?: string }> = {
  day: { label: "今日" },
  "24h": { label: "近 24 小时", compact: "24h" },
  week: { label: "近 7 日", compact: "7日" },
  month: { label: "近 30 日", compact: "30日" },
  all: { label: "全部" },
};

function toCalendarDate(value: string | undefined, fallback: string): CalendarDate {
  try {
    return parseDate(value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : fallback);
  } catch {
    return parseDate(fallback);
  }
}

function formatDate(value: CalendarDate): string {
  const utcDate = new Date(Date.UTC(value.year, value.month - 1, value.day));
  return new Intl.DateTimeFormat("zh-CN", {
    month: "numeric",
    day: "numeric",
    timeZone: "UTC",
  }).format(utcDate);
}

export type PeriodControlsProps = {
  selection: UsageSelection;
  today: string;
  onPeriod: (period: QuickPeriod) => void;
  onDate: (value: string) => void;
  onRange: (from: string, to: string) => void;
};

export default function PeriodControls({
  compact,
  settings,
  selection,
  today,
  onPeriod,
  onDate,
  onRange,
}: PeriodControlsProps & { compact: boolean; settings?: ReactNode }): JSX.Element {
  const maxDate = toCalendarDate(today, today);
  const selectedDate = toCalendarDate(selection.date, today);
  const selectedRange =
    selection.period === "range" && selection.from && selection.to
      ? {
          start: toCalendarDate(selection.from, today),
          end: toCalendarDate(selection.to, today),
        }
      : null;
  const [draftRange, setDraftRange] = useState(selectedRange);
  const [expanded, setExpanded] = useState(false);
  const [customMode, setCustomMode] = useState<"date" | "range">(
    selection.period === "range" ? "range" : "date",
  );

  useEffect(() => {
    setDraftRange(selectedRange);
    setCustomMode(selection.period === "range" ? "range" : "date");
  }, [selection.period, selection.date, selection.from, selection.to, today]);

  const changeRange = (range: typeof selectedRange) => {
    setDraftRange(range);
    if (range?.start && range.end) {
      const normalized = normalizeDateRange(range.start.toString(), range.end.toString(), today);
      if (normalized) onRange(normalized.from, normalized.to);
    }
  };

  return (
    <Disclosure isExpanded={expanded} onExpandedChange={setExpanded}>
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-1 sm:gap-2 lg:grid-cols-1 lg:gap-3">
        <ToggleButtonGroup
          aria-label="快捷统计区间"
          disallowEmptySelection
          fullWidth
          selectedKeys={
            new Set(
              selection.period !== "range" &&
                (selection.period !== "day" || selection.date === today)
                ? [selection.period]
                : [],
            )
          }
          selectionMode="single"
          size={compact ? "lg" : "sm"}
          onSelectionChange={(keys) => {
            const [period] = [...keys];
            if (period && period !== "custom") {
              if (compact) setExpanded(false);
              onPeriod(period as QuickPeriod);
            }
          }}
        >
          {QUICK_PERIODS.map((period) => {
            const { label, compact: shortLabel } = PERIOD_LABELS[period];
            return (
              <ToggleButton
                key={period}
                isIconOnly={compact}
                aria-label={label}
                data-period={period}
                id={period}
              >
                <span className="period-label hidden text-sm min-[521px]:inline">{label}</span>
                <span className="period-compact text-sm min-[521px]:hidden">
                  {shortLabel ?? label}
                </span>
              </ToggleButton>
            );
          })}
        </ToggleButtonGroup>

        <Disclosure.Heading>
          {compact ? (
            <Button
              isIconOnly
              size="lg"
              aria-label="指定日期或日期区间"
              variant={
                selection.period === "range" ||
                (selection.period === "day" && selection.date !== today)
                  ? "primary"
                  : "tertiary"
              }
              slot="trigger"
            >
              <CalendarDotsIcon aria-hidden="true" weight="fill" />
            </Button>
          ) : (
            <Button fullWidth variant="tertiary" slot="trigger">
              指定日期或日期区间
              <Disclosure.Indicator />
            </Button>
          )}
        </Disclosure.Heading>
        {settings}
      </div>
      <Disclosure.Content>
        <Disclosure.Body>
          <div className="grid min-w-0 gap-3">
            <ToggleButtonGroup
              aria-label="自定义统计方式"
              disallowEmptySelection
              fullWidth
              selectedKeys={new Set([customMode])}
              selectionMode="single"
              size="sm"
              onSelectionChange={(keys) => {
                const [mode] = [...keys];
                if (mode === "date" || mode === "range") {
                  setCustomMode(mode);
                  setDraftRange(mode === "range" ? selectedRange : null);
                }
              }}
            >
              <ToggleButton data-period-mode="date" id="date">
                指定日期
              </ToggleButton>
              <ToggleButton data-period-mode="range" id="range">
                日期区间
              </ToggleButton>
            </ToggleButtonGroup>
            {customMode === "date" ? (
              <DatePicker
                maxValue={maxDate}
                value={selectedDate}
                onChange={(date) => {
                  if (date && date.compare(maxDate) <= 0) onDate(date.toString());
                }}
              >
                <Label>统计日期</Label>
                <DateField.Group fullWidth>
                  <DateField.Input>
                    {(segment) => <DateField.Segment segment={segment} />}
                  </DateField.Input>
                  <DateField.Suffix>
                    <DatePicker.Trigger aria-label={`统计日期，当前为 ${formatDate(selectedDate)}`}>
                      <DatePicker.TriggerIndicator />
                    </DatePicker.Trigger>
                  </DateField.Suffix>
                </DateField.Group>
                <DatePicker.Popover>
                  <Calendar aria-label="选择统计日期" maxValue={maxDate}>
                    <Calendar.Header>
                      <Calendar.YearPickerTrigger>
                        <Calendar.YearPickerTriggerHeading />
                        <Calendar.YearPickerTriggerIndicator />
                      </Calendar.YearPickerTrigger>
                      <Calendar.NavButton slot="previous" />
                      <Calendar.NavButton slot="next" />
                    </Calendar.Header>
                    <Calendar.Grid>
                      <Calendar.GridHeader>
                        {(day) => <Calendar.HeaderCell>{day}</Calendar.HeaderCell>}
                      </Calendar.GridHeader>
                      <Calendar.GridBody>
                        {(date) => <Calendar.Cell date={date} />}
                      </Calendar.GridBody>
                    </Calendar.Grid>
                    <Calendar.YearPickerGrid>
                      <Calendar.YearPickerGridBody>
                        {({ year }) => <Calendar.YearPickerCell year={year} />}
                      </Calendar.YearPickerGridBody>
                    </Calendar.YearPickerGrid>
                  </Calendar>
                </DatePicker.Popover>
              </DatePicker>
            ) : (
              <DateRangePicker
                aria-label="指定统计日期区间"
                maxValue={maxDate}
                value={draftRange}
                onChange={changeRange}
              >
                <Label>日期区间</Label>
                <DateField.Group fullWidth>
                  <DateField.Input slot="start">
                    {(segment) => <DateField.Segment segment={segment} />}
                  </DateField.Input>
                  <DateRangePicker.RangeSeparator />
                  <DateField.Input slot="end">
                    {(segment) => <DateField.Segment segment={segment} />}
                  </DateField.Input>
                  <DateField.Suffix>
                    <DateRangePicker.Trigger aria-label="打开区间日历">
                      <DateRangePicker.TriggerIndicator />
                    </DateRangePicker.Trigger>
                  </DateField.Suffix>
                </DateField.Group>
                <DateRangePicker.Popover>
                  <RangeCalendar aria-label="选择统计日期区间" maxValue={maxDate}>
                    <RangeCalendar.Header>
                      <RangeCalendar.YearPickerTrigger>
                        <RangeCalendar.YearPickerTriggerHeading />
                        <RangeCalendar.YearPickerTriggerIndicator />
                      </RangeCalendar.YearPickerTrigger>
                      <RangeCalendar.NavButton slot="previous" />
                      <RangeCalendar.NavButton slot="next" />
                    </RangeCalendar.Header>
                    <RangeCalendar.Grid>
                      <RangeCalendar.GridHeader>
                        {(day) => <RangeCalendar.HeaderCell>{day}</RangeCalendar.HeaderCell>}
                      </RangeCalendar.GridHeader>
                      <RangeCalendar.GridBody>
                        {(date) => <RangeCalendar.Cell date={date} />}
                      </RangeCalendar.GridBody>
                    </RangeCalendar.Grid>
                    <RangeCalendar.YearPickerGrid>
                      <RangeCalendar.YearPickerGridBody>
                        {({ year }) => <RangeCalendar.YearPickerCell year={year} />}
                      </RangeCalendar.YearPickerGridBody>
                    </RangeCalendar.YearPickerGrid>
                  </RangeCalendar>
                </DateRangePicker.Popover>
              </DateRangePicker>
            )}
          </div>
        </Disclosure.Body>
      </Disclosure.Content>
    </Disclosure>
  );
}
