import {
    buildFamilies,
    getName,
    getRelativeStart,
    hasRelativePeriods,
} from './periodFamilies.js'

const relativePeriods = (...names) =>
    Object.fromEntries(
        names.map((name) => [name, { defaultName: name.toLowerCase() }])
    )

const weeks = relativePeriods('THIS_WEEK', 'LAST_WEEK')
const quarters = relativePeriods('THIS_QUARTER')
const financialYears = relativePeriods('THIS_FINANCIAL_YEAR')

// As /api/periodTypes lists them: in display order, relative periods repeated
// for each period type they apply to
const periodTypes = [
    {
        name: 'Daily',
        defaultName: 'Daily',
        relativePeriods: relativePeriods('TODAY'),
    },
    { name: 'Weekly', defaultName: 'Weekly', relativePeriods: weeks },
    {
        name: 'WeeklySunday',
        defaultName: 'Weekly Sunday',
        label: 'EPI week',
        relativePeriods: weeks,
    },
    { name: 'Quarterly', defaultName: 'Quarterly', relativePeriods: quarters },
    {
        name: 'QuarterlyNov',
        defaultName: 'Quarterly November',
        relativePeriods: quarters,
    },
    {
        name: 'Yearly',
        defaultName: 'Yearly',
        relativePeriods: relativePeriods('THIS_YEAR'),
    },
    {
        name: 'FinancialApril',
        defaultName: 'Financial April',
        relativePeriods: financialYears,
    },
    {
        name: 'FinancialNov',
        defaultName: 'Financial November',
        relativePeriods: financialYears,
    },
    { name: 'Lunar', defaultName: 'Lunar month' },
]

const families = buildFamilies(periodTypes)
const family = (id) => families.find((family) => family.id === id)
const settings = {
    analyticsWeeklyStart: 'WEEKLY',
    analyticsFinancialYearStart: 'FINANCIAL_YEAR_APRIL',
}

describe('buildFamilies', () => {
    it('groups period types that have the same relative periods, in server order', () => {
        expect(
            families.map(({ label, types }) => [
                label,
                types.map((type) => type.name),
            ])
        ).toEqual([
            ['Days', ['Daily']],
            ['Weeks', ['Weekly', 'WeeklySunday']],
            ['Quarters', ['Quarterly', 'QuarterlyNov']],
            ['Years', ['Yearly']],
            ['Financial years', ['FinancialApril', 'FinancialNov']],
            ['Lunar month', ['Lunar']],
        ])
    })

    it('lists the relative periods of a family once', () => {
        expect(family('Weekly').relativePeriods).toEqual([
            {
                name: 'THIS_WEEK',
                defaultName: 'this_week',
                resource: 'relativePeriods',
            },
            {
                name: 'LAST_WEEK',
                defaultName: 'last_week',
                resource: 'relativePeriods',
            },
        ])
        expect(family('Lunar').relativePeriods).toEqual([])
    })

    it('says where the name of a period type is saved', () => {
        expect(family('Weekly').types[1]).toEqual({
            name: 'WeeklySunday',
            defaultName: 'Weekly Sunday',
            label: 'EPI week',
            resource: 'periodTypes',
        })
    })

    it('gives weekly and financial year families their start setting', () => {
        expect(families.map(({ startSetting }) => startSetting?.key)).toEqual([
            undefined,
            'analyticsWeeklyStart',
            undefined,
            undefined,
            'analyticsFinancialYearStart',
            undefined,
        ])
    })
})

describe('getName', () => {
    it('is the custom name when there is one', () => {
        expect(
            getName({ defaultName: 'Weekly Sunday', label: 'EPI week' })
        ).toBe('EPI week')
        expect(getName({ defaultName: 'Weekly Sunday' })).toBe('Weekly Sunday')
    })
})

describe('getRelativeStart', () => {
    it('is null for a family without a start setting', () => {
        expect(
            getRelativeStart(family('Daily'), new Set(['Daily']), settings)
        ).toBeNull()
    })

    it('is valid when the setting points to an available period type', () => {
        const start = getRelativeStart(
            family('Weekly'),
            new Set(['Weekly', 'WeeklySunday']),
            settings
        )

        expect(start.key).toBe('analyticsWeeklyStart')
        expect(start.valid).toBe(true)
        expect(start.selected.type.name).toBe('Weekly')
        expect(start.options.map(({ value }) => value)).toEqual([
            'WEEKLY',
            'WEEKLY_SUNDAY',
        ])
    })

    it('is not valid when the setting points to an unavailable period type', () => {
        const start = getRelativeStart(
            family('Weekly'),
            new Set(['WeeklySunday']),
            settings
        )

        expect(start.valid).toBe(false)
        expect(start.selected.value).toBe('WEEKLY')
        expect(start.options.map(({ value }) => value)).toEqual([
            'WEEKLY_SUNDAY',
        ])
    })

    it('leaves out period types the setting has no value for', () => {
        const start = getRelativeStart(
            family('FinancialApril'),
            new Set(['FinancialNov']),
            settings
        )

        expect(start.options).toEqual([])
        expect(start.valid).toBe(false)
    })

    it('has nothing selected for a value it does not know', () => {
        const start = getRelativeStart(family('Weekly'), new Set(['Weekly']), {
            analyticsWeeklyStart: 'WEEKLY_TUESDAY',
        })

        expect(start.selected).toBeUndefined()
        expect(start.valid).toBe(false)
    })
})

describe('hasRelativePeriods', () => {
    it('follows the start setting for families that have one', () => {
        expect(
            hasRelativePeriods(family('Weekly'), new Set(['Weekly']), settings)
        ).toBe(true)
        expect(
            hasRelativePeriods(
                family('Weekly'),
                new Set(['WeeklySunday']),
                settings
            )
        ).toBe(false)
    })

    it('follows the first period type of other families', () => {
        expect(
            hasRelativePeriods(
                family('Quarterly'),
                new Set(['Quarterly']),
                settings
            )
        ).toBe(true)
        expect(
            hasRelativePeriods(
                family('Quarterly'),
                new Set(['QuarterlyNov']),
                settings
            )
        ).toBe(false)
        expect(hasRelativePeriods(family('Daily'), new Set(), settings)).toBe(
            false
        )
    })
})
