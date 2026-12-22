import {
    categories,
    filterSettingsByApiVersion,
    groupSettingsBySection,
} from './settingsCategories.js'

const analyticsSettings = (apiVersion) =>
    filterSettingsByApiVersion({
        settings: categories.analytics.settings,
        apiVersion,
    })

const periodSettings = (apiVersion) =>
    groupSettingsBySection({
        category: 'analytics',
        settings: analyticsSettings(apiVersion),
    })[0].settings

describe('analytics period settings', () => {
    it('are the hide checkboxes in 2.42', () => {
        expect(periodSettings(42)).toEqual([
            'keyHideDailyPeriods',
            'keyHideWeeklyPeriods',
            'keyHideBiWeeklyPeriods',
            'keyHideMonthlyPeriods',
            'keyHideBiMonthlyPeriods',
            'keyAnalysisRelativePeriod',
            'analyticsFinancialYearStart',
        ])
    })

    it('are the period type checkboxes and dropdowns in 2.43', () => {
        expect(periodSettings(43)).toEqual([
            'dataOutputPeriodTypes',
            'keyAnalysisRelativePeriod',
            'analyticsWeeklyStart',
            'analyticsFinancialYearStart',
        ])
    })

    it('are one period configuration from 2.44', () => {
        expect(periodSettings(44)).toEqual(['periodConfiguration'])
        expect(periodSettings(45)).toEqual(['periodConfiguration'])
    })
})

describe('groupSettingsBySection', () => {
    it('splits a category into its sections, in order', () => {
        expect(
            groupSettingsBySection({
                category: 'analytics',
                settings: analyticsSettings(44),
            }).map(({ label }) => label)
        ).toEqual([
            'Period configuration',
            'Display & formatting',
            'Calculation & data output',
            'Caching & performance',
            'Dashboards',
            'Maps',
        ])
    })

    it('keeps a category without sections together', () => {
        const settings = ['keyCalendar', 'keyDateFormat']

        expect(
            groupSettingsBySection({ category: 'calendar', settings })
        ).toEqual([{ section: undefined, label: undefined, settings }])
    })

    it('keeps search results together', () => {
        const settings = ['keyCalendar', 'keyCacheStrategy']

        expect(
            groupSettingsBySection({ category: 'search', settings })
        ).toEqual([{ section: undefined, label: undefined, settings }])
    })
})
