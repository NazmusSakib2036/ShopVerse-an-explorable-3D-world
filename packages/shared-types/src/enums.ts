export const USER_ROLES = ['CUSTOMER', 'SELLER', 'ADMIN'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const USER_STATUSES = ['ACTIVE', 'SUSPENDED', 'DELETED'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const LOCALES = ['en', 'bn'] as const;
export type AppLocale = (typeof LOCALES)[number];

export const SEASONAL_THEMES = ['DEFAULT', 'EID', 'POHELA_BOISHAKH', 'WINTER'] as const;
export type SeasonalTheme = (typeof SEASONAL_THEMES)[number];

export const WEATHER_MODES = ['CLEAR', 'RAIN', 'FOG', 'SNOW', 'FESTIVE'] as const;
export type WeatherMode = (typeof WEATHER_MODES)[number];

export const PAYMENT_PROVIDERS = ['SSLCOMMERZ', 'BKASH', 'NAGAD', 'CARD', 'COD'] as const;
export type PaymentProvider = (typeof PAYMENT_PROVIDERS)[number];
