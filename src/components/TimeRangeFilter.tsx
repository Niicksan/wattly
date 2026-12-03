import { useState } from 'react';
import { Calendar, ChevronDown } from 'lucide-react';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';

export type TimeRange = '3' | '6' | '12' | '24' | 'custom';

interface TimeRangeFilterProps {
  timeRange: TimeRange;
  onTimeRangeChange: (range: TimeRange) => void;
  activeStartDate: string;
  activeEndDate: string;
  onActiveDatesChange: (startDate: string, endDate: string) => void;
}

interface CustomRangeState {
  inputStartDate: string;
  inputEndDate: string;
}

const timeRangeOptions: { key: TimeRange; label: string }[] = [
  { key: '3', label: '3 Months' },
  { key: '6', label: '6 Months' },
  { key: '12', label: '12 Months' },
  { key: '24', label: '24 Months' },
];

function TimeRangeFilter({
  timeRange,
  onTimeRangeChange,
  activeStartDate,
  activeEndDate,
  onActiveDatesChange,
}: TimeRangeFilterProps) {
  const [showRangeDropdown, setShowRangeDropdown] = useState(false);
  const [inputDates, setInputDates] = useState<CustomRangeState>({
    inputStartDate: activeStartDate,
    inputEndDate: activeEndDate,
  });

  // Format date to YYYY-MM
  const formatDateToYyyyMm = (date: Date | null): string => {
    if (!date) return '';
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    return `${year}-${month}`;
  };

  // Parse YYYY-MM to Date
  const parseYyyyMmToDate = (value: string): Date | null => {
    if (!value) return null;
    const [year, month] = value.split('-').map(Number);
    return new Date(year, month - 1, 1);
  };

  const getTimeRangeLabel = (): string => {
    if (timeRange === 'custom') {
      if (activeStartDate && activeEndDate) {
        return `${activeStartDate} → ${activeEndDate}`;
      }
      return 'Custom Range';
    }
    return `${timeRange} Months`;
  };

  const handlePresetSelect = (key: TimeRange) => {
    onTimeRangeChange(key);
    setShowRangeDropdown(false);
  };

  const handleCustomSelect = () => {
    onTimeRangeChange('custom');
  };

  const handleApply = () => {
    if (inputDates.inputStartDate && inputDates.inputEndDate) {
      // Validate: start date must not be after end date
      const startDate = parseYyyyMmToDate(inputDates.inputStartDate);
      const endDate = parseYyyyMmToDate(inputDates.inputEndDate);
      if (startDate && endDate && startDate <= endDate) {
        onActiveDatesChange(inputDates.inputStartDate, inputDates.inputEndDate);
        setShowRangeDropdown(false);
      }
    }
  };

  // Check if dates are valid (start <= end)
  const isDateRangeValid = (): boolean => {
    if (!inputDates.inputStartDate || !inputDates.inputEndDate) return false;
    const startDate = parseYyyyMmToDate(inputDates.inputStartDate);
    const endDate = parseYyyyMmToDate(inputDates.inputEndDate);
    return startDate && endDate && startDate <= endDate;
  };

  return (
    <div className="relative">
      <button
        onClick={() => setShowRangeDropdown(!showRangeDropdown)}
        className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors"
      >
        <Calendar className="w-4 h-4 text-slate-600" />
        <span>{getTimeRangeLabel()}</span>
        <ChevronDown className="w-4 h-4 text-slate-400" />
      </button>

      {showRangeDropdown && (
        <>
          {/* Backdrop */}
          <div
            className="fixed inset-0 z-40"
            onClick={() => setShowRangeDropdown(false)}
          />
          {/* Dropdown */}
          <div className="absolute right-0 top-full mt-2 w-64 bg-white border border-slate-200 rounded-lg shadow-lg z-50 overflow-hidden">
            {/* Preset options */}
            <div className="py-1">
              {timeRangeOptions.map((option) => (
                <button
                  key={option.key}
                  onClick={() => handlePresetSelect(option.key)}
                  className={`w-full text-left px-4 py-2 text-sm hover:bg-slate-50 transition-colors ${
                    timeRange === option.key
                      ? 'bg-slate-100 text-slate-900 font-medium'
                      : 'text-slate-600'
                  }`}
                >
                  {option.label}
                </button>
              ))}
              <button
                onClick={handleCustomSelect}
                className={`w-full text-left px-4 py-2 text-sm hover:bg-slate-50 transition-colors ${
                  timeRange === 'custom'
                    ? 'bg-slate-100 text-slate-900 font-medium'
                    : 'text-slate-600'
                }`}
              >
                Custom Range
              </button>
            </div>
            {/* Custom range inputs - shown when custom is selected */}
            {timeRange === 'custom' && (
              <div className="p-3 border-t border-slate-200 space-y-3 bg-slate-50">
                <p className="text-xs text-slate-500 mb-2">Click to open calendar picker</p>

                {/* From date */}
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">From</label>
                  <div className="flex gap-2">
                    <DatePicker
                      selected={parseYyyyMmToDate(inputDates.inputStartDate)}
                      onChange={(date: Date | null) => {
                        if (date) {
                          setInputDates((prev) => ({
                            ...prev,
                            inputStartDate: formatDateToYyyyMm(date),
                          }));
                        }
                      }}
                      showMonthYearPicker
                      dateFormat="MMMM yyyy"
                      minDate={new Date(2020, 0, 1)}
                      maxDate={parseYyyyMmToDate(inputDates.inputEndDate) || new Date()}
                      placeholderText="Select month..."
                      sx={{ width: '100%' }}
                      className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded focus:ring-2 focus:ring-primary focus:border-primary cursor-pointer with:100%"
                    />
                  </div>
                </div>

                {/* To date */}
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">To</label>
                  <div className="flex gap-2">
                    <DatePicker
                      selected={parseYyyyMmToDate(inputDates.inputEndDate)}
                      onChange={(date: Date | null) => {
                        if (date) {
                          setInputDates((prev) => ({
                            ...prev,
                            inputEndDate: formatDateToYyyyMm(date),
                          }));
                        }
                      }}
                      showMonthYearPicker
                      dateFormat="MMMM yyyy"
                      minDate={parseYyyyMmToDate(inputDates.inputStartDate) || new Date(2020, 0, 1)}
                      maxDate={new Date()}
                      placeholderText="Select month..."
                      sx={{ width: '100%' }}
                      className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded focus:ring-2 focus:ring-primary focus:border-primary cursor-pointer"
                    />
                  </div>
                </div>

                {/* Validation error message */}
                {!isDateRangeValid() && (inputDates.inputStartDate || inputDates.inputEndDate) && (
                  <p className="text-xs text-red-600">
                    {inputDates.inputStartDate && inputDates.inputEndDate
                      ? 'Start date cannot be after end date'
                      : 'Please select both dates'}
                  </p>
                )}

                <button
                  onClick={handleApply}
                  disabled={!isDateRangeValid()}
                  className={`w-full px-3 py-2 text-sm rounded font-medium transition-colors ${
                    isDateRangeValid()
                      ? 'bg-primary text-white hover:bg-primary-dark cursor-pointer'
                      : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  Apply Range
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export default TimeRangeFilter;
