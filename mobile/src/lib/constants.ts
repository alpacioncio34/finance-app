import type { IconName } from '@/components/ui';
import type { AccountType, Every } from '@/lib/types';

export const ACCOUNT_TYPES: { value: AccountType; label: string; icon: IconName }[] = [
  { value: 'checking', label: 'Checking', icon: 'card' },
  { value: 'savings', label: 'Savings', icon: 'trending-up' },
  { value: 'cash', label: 'Cash', icon: 'cash' },
  { value: 'credit', label: 'Credit card', icon: 'card-outline' },
  { value: 'investment', label: 'Investment', icon: 'stats-chart' },
];

export const PERIODS: { value: Every; label: string }[] = [
  { value: 'week', label: 'Every week' },
  { value: 'month', label: 'Every month' },
  { value: 'year', label: 'Every year' },
];

export const CATEGORY_COLORS = [
  '#ef4444', '#f97316', '#eab308', '#84cc16', '#22c55e', '#14b8a6', '#0ea5e9',
  '#3b82f6', '#6366f1', '#a855f7', '#ec4899', '#be185d', '#a16207', '#64748b',
];

export const CATEGORY_ICONS: IconName[] = [
  'cart', 'restaurant', 'cafe', 'home', 'bulb', 'water', 'wifi', 'phone-portrait', 'bus', 'car', 'bicycle', 'airplane',
  'game-controller', 'film', 'musical-notes', 'book', 'school', 'barbell', 'medkit', 'paw', 'people', 'gift', 'shirt', 'cut',
  'hammer', 'repeat', 'briefcase', 'cash', 'ribbon', 'trending-up', 'shield-checkmark', 'ellipsis-horizontal',
];
