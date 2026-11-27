import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Clock,
  AlertTriangle,
  CalendarClock,
  Flag,
} from 'lucide-react';
import { PeriodWindow } from '../types/expense';
import { DailyAllowanceSummary, formatCurrency } from '../utils/periodCalculator';
import { SPRING_CRITICALLY_DAMPED, SPRING_MOMENTUM } from '../lib/motion';

interface BudgetCardProps {
  budget: number;
  totalSpent: number;
  currency: string;
  period: PeriodWindow;
  periodOffset: number;
  /** Daily allowance summary for the current day (weekly/monthly daily tracking). */
  todayAllowance?: DailyAllowanceSummary | null;
  /** Dated one-off with daily tracking that hasn't started: day one's planned allowance. */
  upcomingAllowance?: {
    perDay: number;
    /** e.g. "Dec 20" */
    startLabel: string;
  } | null;
  onPrevPeriod: () => void;
  onNextPeriod: () => void;
  onResetPeriod: () => void;
  onOpenSettings: () => void;
}

/** Raw (uncapped) usage percentage, so overspend reads as e.g. 120%. */
const usagePercent = (spent: number, total: number): number =>
  total > 0 ? (spent / total) * 100 : spent > 0 ? 100 : 0;

const PercentRow: React.FC<{ percent: number; isOver: boolean; colorClass: string }> = ({
  percent,
  isOver,
  colorClass,
}) => {
  const used = Math.round(percent);
  const rest = Math.abs(100 - used);
  return (
    <div className="flex items-center justify-between text-[12px] font-medium tabular-nums">
      <span className={colorClass}>{used}% used</span>
      <span className={isOver ? 'text-[#FF3B30] dark:text-[#FF453A]' : 'text-neutral-400 dark:text-neutral-500'}>
        {isOver ? `${rest}% over` : `${rest}% left`}
      </span>
    </div>
  );
};

export const BudgetCard: React.FC<BudgetCardProps> = ({
  budget,
  totalSpent,
  currency,
  period,
  periodOffset,
  todayAllowance,
  upcomingAllowance,
  onPrevPeriod,
  onNextPeriod,
  onResetPeriod,
  onOpenSettings,
}) => {
  const safeBudget = Math.max(0, budget);
  const leftover = safeBudget - totalSpent;
  const isOverBudget = leftover < -0.004;
  const remainingRatio = safeBudget > 0 ? leftover / safeBudget : 0;
  const isWarning = !isOverBudget && safeBudget > 0 && remainingRatio < 0.15;
  const isOverTodayAllowance =
    todayAllowance != null && todayAllowance.remainingToday < -0.004;
  const todaySpentPercentage = !todayAllowance
    ? 0
    : todayAllowance.allowance > 0
      ? Math.min(100, Math.max(0, (todayAllowance.spentToday / todayAllowance.allowance) * 100))
      : todayAllowance.spentToday > 0
        ? 100
        : 0;
  const isTodayWarning =
    todayAllowance != null &&
    !isOverTodayAllowance &&
    todayAllowance.allowance > 0 &&
    todayAllowance.remainingToday / todayAllowance.allowance < 0.15;
  const todayBarColorClass = isOverTodayAllowance
    ? 'bg-[#FF3B30] dark:bg-[#FF453A]'
    : isTodayWarning
      ? 'bg-[#FF9500] dark:bg-[#FF9F0A]'
      : 'bg-[#34C759] dark:bg-[#30D158]';

  const unusedBudget = todayAllowance?.unusedBudget;
  const hasPriorUnused =
    unusedBudget != null && unusedBudget.availableFromPriorDays > 0.004;
  const isUnusedDepletedOver =
    unusedBudget != null && unusedBudget.overspentBy > 0.004;
  const isUnusedWarning =
    unusedBudget != null &&
    hasPriorUnused &&
    !isUnusedDepletedOver &&
    unusedBudget.remaining / unusedBudget.availableFromPriorDays < 0.15;
  const unusedConsumedTotal = unusedBudget
    ? unusedBudget.usedToday + unusedBudget.overspentBy
    : 0;
  const unusedBarPercentage =
    !unusedBudget || !hasPriorUnused
      ? 0
      : Math.min(
          100,
          Math.max(
            0,
            (unusedConsumedTotal / unusedBudget.availableFromPriorDays) * 100,
          ),
        );
  const unusedBarColorClass = isUnusedDepletedOver
    ? 'bg-[#FF3B30] dark:bg-[#FF453A]'
    : isUnusedWarning || (hasPriorUnused && unusedBudget && unusedBudget.remaining <= 0.004)
      ? 'bg-[#FF9500] dark:bg-[#FF9F0A]'
      : 'bg-[#34C759] dark:bg-[#30D158]';

  const spentPercentage =
    safeBudget > 0 ? Math.min(100, Math.max(0, (totalSpent / safeBudget) * 100)) : totalSpent > 0 ? 100 : 0;

  // Color state tokens following Apple semantic colors
  const balanceColorClass = isOverBudget
    ? 'text-[#FF3B30] dark:text-[#FF453A]'
    : isWarning
      ? 'text-[#FF9500] dark:text-[#FF9F0A]'
      : 'text-neutral-900 dark:text-white';

  const barColorClass = isOverBudget
    ? 'bg-[#FF3B30] dark:bg-[#FF453A]'
    : isWarning
      ? 'bg-[#FF9500] dark:bg-[#FF9F0A]'
      : 'bg-[#34C759] dark:bg-[#30D158]';

  const statusBadgeClass = isOverBudget
    ? 'bg-[#FF3B30]/[0.12] text-[#FF3B30] dark:bg-[#FF453A]/[0.18] dark:text-[#FF453A]'
    : isWarning
      ? 'bg-[#FF9500]/[0.12] text-[#D97706] dark:bg-[#FF9F0A]/[0.18] dark:text-[#FF9F0A]'
      : 'bg-[#34C759]/[0.12] text-[#248A3D] dark:bg-[#30D158]/[0.18] dark:text-[#30D158]';

  const oneOff = period.oneOff;
  const isOneOffEnded = oneOff?.status === 'ended';
  const isOneOffUpcoming = oneOff?.status === 'upcoming';
  // An ended one-off reads as neutral grey, except when overspending still wins.
  const endedBadgeClass =
    'bg-black/[0.06] text-neutral-500 dark:bg-white/[0.08] dark:text-neutral-400';
  const effectiveStatusBadgeClass =
    isOneOffEnded && !isOverBudget ? endedBadgeClass : statusBadgeClass;
  const periodPillLabel = oneOff
    ? oneOff.dated
      ? period.label
      : 'One-off'
    : period.label;

  return (
    <motion.section
      layout
      transition={SPRING_CRITICALLY_DAMPED}
      aria-label="Budget overview"
      className="w-full select-none"
    >
      {/* Top Bar: Active Cycle Navigation & Countdown Pill */}
      <div className="flex items-center justify-between gap-2 mb-4">
        {oneOff ? (
          <div
            role="group"
            aria-label={
              oneOff.dated
                ? `Budget period: ${period.label}`
                : 'One-off budget period'
            }
            className="inline-flex items-center bg-white/90 dark:bg-neutral-900/80 border border-black/[0.055] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.03)] rounded-full p-0.5"
          >
            <span className="px-3.5 py-2 text-[13px] font-semibold tracking-tight text-neutral-800 dark:text-neutral-100 whitespace-nowrap">
              {periodPillLabel}
            </span>
          </div>
        ) : (
          <div className="inline-flex items-center bg-white/90 dark:bg-neutral-900/80 border border-black/[0.055] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.03)] rounded-full p-0.5">
            <button
              type="button"
              onClick={onPrevPeriod}
              aria-label="Previous budget period"
              className="pressable touch-target flex items-center justify-center w-9 h-9 rounded-full text-neutral-600 dark:text-neutral-300 hover:bg-black/[0.05] dark:hover:bg-white/[0.08]"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={`${period.start.getTime()}-${period.end.getTime()}`}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={SPRING_CRITICALLY_DAMPED}
                className="px-2.5 text-[13px] font-semibold tracking-tight text-neutral-800 dark:text-neutral-100 whitespace-nowrap"
              >
                {period.label}
              </motion.span>
            </AnimatePresence>

            <button
              type="button"
              onClick={onNextPeriod}
              disabled={periodOffset >= 0}
              aria-label="Next budget period"
              className="pressable touch-target flex items-center justify-center w-9 h-9 rounded-full text-neutral-600 dark:text-neutral-300 hover:bg-black/[0.05] dark:hover:bg-white/[0.08] disabled:opacity-30 disabled:pointer-events-none"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="flex items-center gap-1.5">
          {!oneOff && periodOffset !== 0 && (
            <motion.button
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={SPRING_CRITICALLY_DAMPED}
              type="button"
              onClick={onResetPeriod}
              aria-label="Jump to current period"
              className="pressable inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[12px] font-medium bg-[#007AFF]/[0.12] text-[#007AFF] dark:bg-[#0A84FF]/20 dark:text-[#0A84FF]"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Current</span>
            </motion.button>
          )}

          <span
            aria-label={`Budget status: ${period.countdownLabel}`}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[12px] font-medium ${effectiveStatusBadgeClass}`}
          >
            {isOverBudget ? (
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            ) : isOneOffEnded ? (
              <Flag className="w-3.5 h-3.5 shrink-0" />
            ) : isOneOffUpcoming ? (
              <CalendarClock className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <Clock className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="truncate max-w-[130px]">{period.countdownLabel}</span>
          </span>
        </div>
      </div>

      {/* Primary Hero Metric: Leftover Balance */}
      <div className="mb-5">
        <div className="flex items-baseline justify-between">
          <span className="text-[12px] font-semibold uppercase tracking-[0.06em] text-neutral-400 dark:text-neutral-500">
            {isOverBudget ? 'Over Budget By' : 'Leftover Balance'}
          </span>
          <button
            type="button"
            onClick={onOpenSettings}
            className="pressable text-[12px] font-medium text-[#007AFF] dark:text-[#0A84FF] hover:underline py-1"
          >
            Edit Budget
          </button>
        </div>

        <motion.div
          key={leftover}
          initial={{ scale: 0.985, opacity: 0.85 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={SPRING_CRITICALLY_DAMPED}
          className={`type-hero tabular-nums mt-0.5 ${balanceColorClass}`}
        >
          {isOverBudget
            ? `−${formatCurrency(Math.abs(leftover), currency)}`
            : formatCurrency(leftover, currency)}
        </motion.div>
      </div>

      {/* Fluid Spring Progress Track */}
      <div className="space-y-2">
        <div
          role="progressbar"
          aria-valuenow={Math.round(spentPercentage)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Budget usage percentage"
          className="h-2.5 w-full rounded-full bg-black/[0.06] dark:bg-white/[0.08] overflow-hidden p-0.5"
        >
          <motion.div
            initial={false}
            animate={{ width: `${spentPercentage}%` }}
            transition={SPRING_MOMENTUM}
            className={`h-full rounded-full ${barColorClass}`}
          />
        </div>
        <PercentRow
          percent={usagePercent(totalSpent, safeBudget)}
          isOver={isOverBudget}
          colorClass={isOverBudget || isWarning ? balanceColorClass : 'text-neutral-600 dark:text-neutral-300'}
        />

        {/* Secondary Metrics Row: Spent vs Total Budget */}
        <div className="grid grid-cols-2 gap-3 pt-2">
          <div className="rounded-2xl bg-white/90 dark:bg-neutral-900/80 px-3.5 py-2.5 border border-black/[0.055] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <div className="text-[11px] font-medium uppercase tracking-[0.05em] text-neutral-400 dark:text-neutral-500">
              Total Spent
            </div>
            <div className="text-[16px] font-semibold tabular-nums tracking-tight text-neutral-800 dark:text-neutral-100 mt-0.5">
              {formatCurrency(totalSpent, currency)}
            </div>
          </div>

          <div className="rounded-2xl bg-white/90 dark:bg-neutral-900/80 px-3.5 py-2.5 border border-black/[0.055] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <div className="text-[11px] font-medium uppercase tracking-[0.05em] text-neutral-400 dark:text-neutral-500">
              Total Budget
            </div>
            <div className="text-[16px] font-semibold tabular-nums tracking-tight text-neutral-800 dark:text-neutral-100 mt-0.5">
              {formatCurrency(safeBudget, currency)}
            </div>
          </div>

          {/* Planned Daily Allowance Tile (dated one-off that hasn't started yet) */}
          {!todayAllowance && upcomingAllowance && (
            <div className="col-span-2 rounded-2xl bg-white/90 dark:bg-neutral-900/80 px-3.5 py-2.5 border border-black/[0.055] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
              <div className="flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-medium uppercase tracking-[0.05em] text-neutral-400 dark:text-neutral-500">
                    Daily Allowance
                  </div>
                  <div className="text-[16px] font-semibold tabular-nums tracking-tight mt-0.5 text-neutral-800 dark:text-neutral-100">
                    {formatCurrency(upcomingAllowance.perDay, currency)}
                  </div>
                </div>
                <div className="text-right text-[12px] font-medium tabular-nums text-neutral-400 dark:text-neutral-500 pb-0.5">
                  per day from {upcomingAllowance.startLabel}
                </div>
              </div>
            </div>
          )}

          {/* Rolling Daily Allowance Tile (weekly/monthly daily tracking) */}
          {todayAllowance && (
            <div className="col-span-2 rounded-2xl bg-white/90 dark:bg-neutral-900/80 px-3.5 py-2.5 border border-black/[0.055] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
              <div className="flex items-end justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] font-medium uppercase tracking-[0.05em] text-neutral-400 dark:text-neutral-500">
                  {isOverTodayAllowance ? 'Over Today' : 'Left Today'}
                </div>
                <div
                  className={`text-[16px] font-semibold tabular-nums tracking-tight mt-0.5 ${
                    isOverTodayAllowance
                      ? 'text-[#FF3B30] dark:text-[#FF453A]'
                      : 'text-neutral-800 dark:text-neutral-100'
                  }`}
                >
                  {formatCurrency(Math.abs(todayAllowance.remainingToday), currency)}
                </div>
              </div>
              <div className="text-right text-[12px] font-medium tabular-nums text-neutral-400 dark:text-neutral-500 pb-0.5">
                of {formatCurrency(todayAllowance.allowance, currency)} daily
              </div>
              </div>
              <div
                role="progressbar"
                aria-valuenow={Math.round(todaySpentPercentage)}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Today's allowance usage percentage"
                className="mt-2 h-2 w-full rounded-full bg-black/[0.06] dark:bg-white/[0.08] overflow-hidden p-0.5"
              >
                <motion.div
                  initial={false}
                  animate={{ width: `${todaySpentPercentage}%` }}
                  transition={SPRING_MOMENTUM}
                  className={`h-full rounded-full ${todayBarColorClass}`}
                />
              </div>
              <div className="mt-1.5">
                <PercentRow
                  percent={usagePercent(todayAllowance.spentToday, todayAllowance.allowance)}
                  isOver={isOverTodayAllowance}
                  colorClass={
                    isOverTodayAllowance
                      ? 'text-[#FF3B30] dark:text-[#FF453A]'
                      : isTodayWarning
                        ? 'text-[#FF9500] dark:text-[#FF9F0A]'
                        : 'text-neutral-600 dark:text-neutral-300'
                  }
                />
              </div>

              {unusedBudget && (
                <div className="mt-3 pt-3 border-t border-black/[0.055] dark:border-white/[0.08]">
                  <div className="flex items-end justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium uppercase tracking-[0.05em] text-neutral-400 dark:text-neutral-500">
                        Unused Budget
                      </div>
                      <div
                        className={`text-[16px] font-semibold tabular-nums tracking-tight mt-0.5 ${
                          isUnusedDepletedOver
                            ? 'text-[#FF3B30] dark:text-[#FF453A]'
                            : !hasPriorUnused
                              ? 'text-neutral-500 dark:text-neutral-400'
                              : 'text-neutral-800 dark:text-neutral-100'
                        }`}
                      >
                        {formatCurrency(unusedBudget.remaining, currency)}
                      </div>
                    </div>
                    <div className="text-right text-[12px] font-medium tabular-nums text-neutral-400 dark:text-neutral-500 pb-0.5">
                      {hasPriorUnused
                        ? `of ${formatCurrency(unusedBudget.availableFromPriorDays, currency)} from prior days`
                        : 'from prior days'}
                    </div>
                  </div>
                  <div
                    role="progressbar"
                    aria-valuenow={Math.round(unusedBarPercentage)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label="Unused budget usage percentage"
                    className="mt-2 h-2 w-full rounded-full bg-black/[0.06] dark:bg-white/[0.08] overflow-hidden p-0.5"
                  >
                    <motion.div
                      initial={false}
                      animate={{ width: `${unusedBarPercentage}%` }}
                      transition={SPRING_MOMENTUM}
                      className={`h-full rounded-full ${unusedBarColorClass}`}
                    />
                  </div>
                  <div className="mt-1.5">
                    {hasPriorUnused ? (
                      <PercentRow
                        percent={usagePercent(
                          unusedConsumedTotal,
                          unusedBudget.availableFromPriorDays,
                        )}
                        isOver={isUnusedDepletedOver}
                        colorClass={
                          isUnusedDepletedOver
                            ? 'text-[#FF3B30] dark:text-[#FF453A]'
                            : isUnusedWarning || unusedBudget.remaining <= 0.004
                              ? 'text-[#FF9500] dark:text-[#FF9F0A]'
                              : 'text-neutral-600 dark:text-neutral-300'
                        }
                      />
                    ) : (
                      <div className="flex items-center justify-between text-[12px] font-medium tabular-nums text-neutral-400 dark:text-neutral-500">
                        <span>0% used</span>
                        <span>None from prior days</span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </motion.section>
  );
};
