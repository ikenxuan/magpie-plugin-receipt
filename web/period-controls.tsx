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
import { useEffect, useState } from "react";
import { parseDate, type CalendarDate } from "@internationalized/date";
import type { JSX } from "react";
import type { QuickPeriod, UsageSelection } from "./core.ts";

const PERIODS: Array<{ id: QuickPeriod; label: string }> = [
  { id: "day", label: "今日" },
  { id: "week", label: "近 7 日" },
  { id: "month", label: "近 30 日" },
  { id: "all", label: "全部" },
];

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
  onPeriod(period: QuickPeriod): void;
  onDate(value: string): void;
  onRange(from: string, to: string): void;
};

export default function PeriodControls({
  selection,
  today,
  onPeriod,
  onDate,
  onRange,
}: PeriodControlsProps): JSX.Element {
  const maxDate = toCalendarDate(today, today);
  const selectedDate = toCalendarDate(
    selection.period === "day" ? selection.date : today,
    today,
  );
  const selectedRange =
    selection.period === "range" && selection.from && selection.to
      ? {
          start: toCalendarDate(selection.from, today),
          end: toCalendarDate(selection.to, today),
        }
      : null;
  const [draftRange, setDraftRange] = useState(selectedRange);
  const [rangeError, setRangeError] = useState("");

  useEffect(() => {
    setDraftRange(selectedRange);
    setRangeError("");
  }, [selection.period, selection.from, selection.to, today]);

  const changeRange = (range: typeof selectedRange) => {
    setDraftRange(range);
    setRangeError("");
  };

  const applyRange = () => {
    if (!draftRange) {
      setRangeError("请选择开始和结束日期。");
      return;
    }

    if (draftRange.end.compare(maxDate) > 0) {
      setRangeError("结束日期不能晚于今天。");
      return;
    }

    const [from, to] = draftRange.start.compare(draftRange.end) <= 0
      ? [draftRange.start, draftRange.end]
      : [draftRange.end, draftRange.start];
    onRange(from.toString(), to.toString());
    setRangeError("");
  };

  return (
    <div className="grid min-w-0 gap-3">
      <ToggleButtonGroup
        aria-label="快捷统计区间"
        disallowEmptySelection
        fullWidth
        selectedKeys={new Set([selection.period === "range" ? "custom" : selection.period])}
        selectionMode="single"
        size="sm"
        onSelectionChange={(keys) => {
          const [period] = [...keys];
          if (period && period !== "custom") onPeriod(period as QuickPeriod);
        }}
      >
        {PERIODS.map((period) => (
          <ToggleButton key={period.id} data-period={period.id} id={period.id}>
            <span className="period-label hidden min-[521px]:inline">{period.label}</span>
            <span className="period-compact min-[521px]:hidden">
              {period.id === "week" ? "7 日" : period.id === "month" ? "30 日" : period.label}
            </span>
          </ToggleButton>
        ))}
        <ToggleButton data-period="custom" id="custom">
          自选
        </ToggleButton>
      </ToggleButtonGroup>

      <Disclosure>
        <Disclosure.Heading>
          <Button fullWidth variant="tertiary" slot="trigger">
            指定日期或日期区间
            <Disclosure.Indicator />
          </Button>
        </Disclosure.Heading>
        <Disclosure.Content>
          <Disclosure.Body>
            <div className="grid min-w-0 gap-3">
              <DatePicker
                maxValue={maxDate}
                value={selectedDate}
                onChange={(date) => {
                  if (date && date.compare(maxDate) <= 0) onDate(date.toString());
                }}
              >
                <Label>指定日期</Label>
                <DateField.Group fullWidth>
                  <DateField.Input>
                    {(segment) => <DateField.Segment segment={segment} />}
                  </DateField.Input>
                  <DateField.Suffix>
                    <DatePicker.Trigger aria-label={`指定日期，当前为 ${formatDate(selectedDate)}`}>
                      <DatePicker.TriggerIndicator />
                    </DatePicker.Trigger>
                  </DateField.Suffix>
                </DateField.Group>
                <DatePicker.Popover>
                  <Calendar aria-label="选择统计日期" maxValue={maxDate}>
                    <Calendar.Header>
                      <Calendar.Heading />
                      <Calendar.NavButton slot="previous" />
                      <Calendar.NavButton slot="next" />
                    </Calendar.Header>
                    <Calendar.Grid>
                      <Calendar.GridHeader>
                        {(day) => <Calendar.HeaderCell>{day}</Calendar.HeaderCell>}
                      </Calendar.GridHeader>
                      <Calendar.GridBody>{(date) => <Calendar.Cell date={date} />}</Calendar.GridBody>
                    </Calendar.Grid>
                  </Calendar>
                </DatePicker.Popover>
              </DatePicker>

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
                      <RangeCalendar.Heading />
                      <RangeCalendar.NavButton slot="previous" />
                      <RangeCalendar.NavButton slot="next" />
                    </RangeCalendar.Header>
                    <RangeCalendar.Grid>
                      <RangeCalendar.GridHeader>
                        {(day) => <RangeCalendar.HeaderCell>{day}</RangeCalendar.HeaderCell>}
                      </RangeCalendar.GridHeader>
                      <RangeCalendar.GridBody>{(date) => <RangeCalendar.Cell date={date} />}</RangeCalendar.GridBody>
                    </RangeCalendar.Grid>
                  </RangeCalendar>
                </DateRangePicker.Popover>
              </DateRangePicker>
              <Button variant="secondary" onPress={applyRange}>
                应用日期区间
              </Button>
              <p role="status" aria-live="polite" className="m-0 text-sm text-danger">
                {rangeError}
              </p>
            </div>
          </Disclosure.Body>
        </Disclosure.Content>
      </Disclosure>
    </div>
  );
}
