'use client';

// Date, time and extended inputs. One export line per component.
export { I18nProvider, useLocale } from 'react-aria-components';
export type { DateValue, TimeValue } from 'react-aria-components';

export { Calendar, RangeCalendar } from './calendar/Calendar';
export type { CalendarProps, RangeCalendarProps } from './calendar/Calendar';
export { CalendarGrid, CalendarHeader, CalendarPanel, MonthGrid, YearGrid } from './calendar/parts';
export type { CalendarGridProps, CalendarHeaderProps } from './calendar/parts';

export { DateField, TimeField } from './date-field/DateField';
export type { DateFieldProps, TimeFieldProps } from './date-field/DateField';

export { DatePicker, DateRangePicker, rangePresets } from './date-picker/DatePicker';
export type { DatePickerProps, DatePreset, DateRangePickerProps } from './date-picker/DatePicker';
export { DateRangeFilter } from './date-picker/DateRangeFilter';
export type { DateRangeFilterProps } from './date-picker/DateRangeFilter';
export { PresetList } from './date-picker/PresetList';
export type { PresetListItem, PresetListProps } from './date-picker/PresetList';
export { parseDateText } from './date-picker/parseDate';
export type { ParsedDate, ParseDateOptions } from './date-picker/parseDate';
export { describeRange, formatRange, isRelativeRange, parseRange, resolveRange, stringifyRange } from './date-picker/range';
export type { AbsoluteRange, DateRangeValue, DateSelection, PeriodRange, RangeUnit, RelativeRange, ResolveRangeOptions, RollingRange } from './date-picker/range';

export { TextArea } from './text-area/TextArea';
export type { TextAreaProps } from './text-area/TextArea';

export { PasswordField } from './password-field/PasswordField';
export type { PasswordFieldProps, PasswordRequirement } from './password-field/PasswordField';

export { PinInput } from './pin-input/PinInput';
export type { PinInputProps } from './pin-input/PinInput';

export { TagField } from './tag-field/TagField';
export type { TagFieldProps } from './tag-field/TagField';

export { FileUpload } from './file-upload/FileUpload';
export type { FileUploadProps } from './file-upload/FileUpload';
export { useFileUpload } from './file-upload/useFileUpload';
export type { UploadItem, UseFileUploadOptions } from './file-upload/useFileUpload';

export { InlineEdit } from './inline-edit/InlineEdit';
export type { InlineEditProps } from './inline-edit/InlineEdit';

export { ErrorSummary, focusField, useErrorSummary } from './error-summary/ErrorSummary';
export type { ErrorSummaryProps, FormProblem } from './error-summary/ErrorSummary';
