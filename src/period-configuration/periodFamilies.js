import i18n from '@dhis2/d2-i18n'

// Yearly is always available for analysis: the server adds it back if it is left out.
export const MANDATORY_PERIOD_TYPE = 'Yearly'

// Relative weeks and relative financial years follow one period type each.
// These system settings choose which one, with these values.
export const weeklyStartToPeriodType = {
    WEEKLY: 'Weekly',
    WEEKLY_WEDNESDAY: 'WeeklyWednesday',
    WEEKLY_THURSDAY: 'WeeklyThursday',
    WEEKLY_FRIDAY: 'WeeklyFriday',
    WEEKLY_SATURDAY: 'WeeklySaturday',
    WEEKLY_SUNDAY: 'WeeklySunday',
}

export const financialYearStartToPeriodType = {
    FINANCIAL_YEAR_FEBRUARY: 'FinancialFeb',
    FINANCIAL_YEAR_APRIL: 'FinancialApril',
    FINANCIAL_YEAR_JULY: 'FinancialJuly',
    FINANCIAL_YEAR_AUGUST: 'FinancialAug',
    FINANCIAL_YEAR_SEPTEMBER: 'FinancialSep',
    FINANCIAL_YEAR_OCTOBER: 'FinancialOct',
}

const startSettings = [
    { key: 'analyticsWeeklyStart', periodTypes: weeklyStartToPeriodType },
    {
        key: 'analyticsFinancialYearStart',
        periodTypes: financialYearStartToPeriodType,
    },
]

// Keyed by a period type in the family. A family the app does not know is
// labelled with the name of its first period type.
const getFamilyLabels = () => ({
    Daily: i18n.t('Days'),
    Weekly: i18n.t('Weeks'),
    BiWeekly: i18n.t('Bi-weeks'),
    Monthly: i18n.t('Months'),
    BiMonthly: i18n.t('Bi-months'),
    Quarterly: i18n.t('Quarters'),
    SixMonthly: i18n.t('Six months'),
    Yearly: i18n.t('Years'),
    FinancialApril: i18n.t('Financial years'),
})

// The name an admin has given a period, or else the name it comes with.
export const getName = (item) => item.label || item.defaultName

/**
 * Groups the period types of /api/periodTypes into families, in server order.
 * Period types that have the same relative periods, such as all the weekly
 * ones, are one family. Period types and relative periods both become items
 * with the resource their name is saved to.
 */
export const buildFamilies = (periodTypes) => {
    const labels = getFamilyLabels()
    const families = new Map()

    periodTypes.forEach(({ relativePeriods = {}, ...periodType }) => {
        const key = Object.keys(relativePeriods).join() || periodType.name

        if (!families.has(key)) {
            families.set(key, {
                id: periodType.name,
                types: [],
                relativePeriods: Object.entries(relativePeriods).map(
                    ([name, relativePeriod]) => ({
                        ...relativePeriod,
                        name,
                        resource: 'relativePeriods',
                    })
                ),
            })
        }
        families.get(key).types.push({ ...periodType, resource: 'periodTypes' })
    })

    return [...families.values()].map((family) => {
        const names = family.types.map((type) => type.name)

        return {
            ...family,
            label:
                labels[names.find((name) => labels[name])] ??
                family.types[0].defaultName,
            startSetting: startSettings.find(({ periodTypes }) =>
                Object.values(periodTypes).some((name) => names.includes(name))
            ),
        }
    })
}

/**
 * Which period type the relative periods of a family follow, for the families
 * that have a setting for it. `options` are the available period types the
 * setting can point to and `selected` is the one it points to now. Relative
 * periods only show in analytics apps while the setting is `valid`: it points
 * to a period type that is available.
 */
export const getRelativeStart = (family, enabled, settings) => {
    if (!family.startSetting) {
        return null
    }
    const { key, periodTypes } = family.startSetting
    const candidates = family.types.flatMap((type) => {
        const value = Object.keys(periodTypes).find(
            (value) => periodTypes[value] === type.name
        )
        return value ? [{ value, type }] : []
    })
    const options = candidates.filter(({ type }) => enabled.has(type.name))
    const selected = candidates.find(({ value }) => value === settings[key])

    return { key, options, selected, valid: options.includes(selected) }
}

export const hasEnabledType = (family, enabled) =>
    family.types.some((type) => enabled.has(type.name))

// Whether analytics apps show the relative periods of a family. They follow
// one period type: the one the start setting points to, or else the first of
// the family, and show while that period type is available.
export const hasRelativePeriods = (family, enabled, settings) =>
    family.startSetting
        ? getRelativeStart(family, enabled, settings).valid
        : enabled.has(family.types[0].name)
