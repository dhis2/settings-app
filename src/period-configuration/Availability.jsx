import i18n from '@dhis2/d2-i18n'
import {
    Checkbox,
    IconEdit16,
    IconWarning16,
    SingleSelectField,
    SingleSelectOption,
} from '@dhis2/ui'
import PropTypes from 'prop-types'
import React from 'react'
import settingsActions from '../settingsActions.js'
import styles from './PeriodConfiguration.module.css'
import {
    MANDATORY_PERIOD_TYPE,
    getName,
    getRelativeStart,
    hasEnabledType,
    hasRelativePeriods,
} from './periodFamilies.js'

// Names can be custom ones, so they go into the text as they are
const interpolation = { escapeValue: false }

const notAvailable = (name) =>
    i18n.t('{{name}} (not available)', { name, interpolation })

const TypeRow = ({ type, checked, canRename, onToggle, onRename }) => {
    const mandatory = type.name === MANDATORY_PERIOD_TYPE

    return (
        <div
            className={styles.typeRow}
            title={
                mandatory
                    ? i18n.t(
                          'This period type is always enabled and cannot be disabled'
                      )
                    : undefined
            }
        >
            <Checkbox
                dense
                checked={checked}
                disabled={mandatory}
                label={
                    type.label ? (
                        <span>
                            {type.label}{' '}
                            <span className={styles.defaultName}>
                                {type.defaultName}
                            </span>
                        </span>
                    ) : (
                        type.defaultName
                    )
                }
                onChange={onToggle}
            />
            {canRename && checked && (
                <button
                    type="button"
                    className={styles.renameButton}
                    title={i18n.t('Rename')}
                    aria-label={i18n.t('Rename {{name}}', {
                        name: getName(type),
                        interpolation,
                    })}
                    onClick={onRename}
                >
                    <IconEdit16 />
                </button>
            )}
        </div>
    )
}

TypeRow.propTypes = {
    checked: PropTypes.bool.isRequired,
    type: PropTypes.object.isRequired,
    onRename: PropTypes.func.isRequired,
    onToggle: PropTypes.func.isRequired,
    canRename: PropTypes.bool,
}

const Warning = ({ children }) => (
    <p className={styles.warning} role="status">
        <IconWarning16 />
        {children}
    </p>
)

Warning.propTypes = {
    children: PropTypes.node.isRequired,
}

// The period type the relative periods of a family follow: a choice for weeks
// and financial years, and the first period type of the family for the others
const RelativeStart = ({ family, enabled, settings }) => {
    const start = getRelativeStart(family, enabled, settings)

    if (!hasEnabledType(family, enabled)) {
        return null
    }
    if (!start) {
        return hasRelativePeriods(family, enabled, settings) ? null : (
            <div className={styles.relativeStart}>
                <Warning>
                    {i18n.t(
                        'Relative periods are hidden in analytics apps until {{periodType}} is available.',
                        {
                            periodType: getName(family.types[0]),
                            interpolation,
                        }
                    )}
                </Warning>
            </div>
        )
    }
    const { key, options, selected, valid } = start
    // What the setting points to stays listed until another one is chosen
    const choices = valid || !selected ? options : [...options, selected]

    return (
        <div className={styles.relativeStart}>
            {options.length > 0 ? (
                <SingleSelectField
                    dense
                    label={i18n.t('Relative periods use')}
                    selected={selected?.value ?? ''}
                    warning={!valid}
                    validationText={
                        valid
                            ? undefined
                            : i18n.t(
                                  'Relative periods are hidden in analytics apps until they use an available period type.'
                              )
                    }
                    onChange={({ selected }) =>
                        settingsActions.saveKey(key, selected)
                    }
                >
                    {choices.map(({ value, type }) => (
                        <SingleSelectOption
                            key={value}
                            value={value}
                            label={
                                enabled.has(type.name)
                                    ? getName(type)
                                    : notAvailable(getName(type))
                            }
                        />
                    ))}
                </SingleSelectField>
            ) : (
                <Warning>
                    {i18n.t(
                        'Relative periods are hidden in analytics apps, because they cannot use any of the available period types.'
                    )}
                </Warning>
            )}
        </div>
    )
}

RelativeStart.propTypes = {
    enabled: PropTypes.instanceOf(Set).isRequired,
    family: PropTypes.object.isRequired,
    settings: PropTypes.object.isRequired,
}

const DefaultRelativePeriod = ({ families, enabled, settings }) => {
    const value = settings.keyAnalysisRelativePeriod
    // The relative periods analytics apps show, and the saved one even if it is not one of them
    const options = families.flatMap((family) => {
        const available = hasRelativePeriods(family, enabled, settings)
        return family.relativePeriods
            .filter(
                (relativePeriod) => available || relativePeriod.name === value
            )
            .map((relativePeriod) => ({ ...relativePeriod, available }))
    })
    const selected = options.find((option) => option.name === value)
    const unavailable = selected && !selected.available

    return (
        <div className={styles.defaultRelativePeriod}>
            <SingleSelectField
                label={i18n.t('Default relative period for analysis')}
                selected={selected ? value : ''}
                warning={unavailable}
                validationText={
                    unavailable
                        ? i18n.t(
                              'This relative period is not available in analytics apps.'
                          )
                        : undefined
                }
                helpText={i18n.t(
                    'Used in analytics apps when no period is chosen.'
                )}
                onChange={({ selected }) =>
                    settingsActions.saveKey(
                        'keyAnalysisRelativePeriod',
                        selected
                    )
                }
            >
                {options.map((option) => (
                    <SingleSelectOption
                        key={option.name}
                        value={option.name}
                        label={
                            option.available
                                ? getName(option)
                                : notAvailable(getName(option))
                        }
                    />
                ))}
            </SingleSelectField>
        </div>
    )
}

DefaultRelativePeriod.propTypes = {
    enabled: PropTypes.instanceOf(Set).isRequired,
    families: PropTypes.array.isRequired,
    settings: PropTypes.object.isRequired,
}

// Two columns of about the same height. They depend only on what the server
// lists, so nothing moves between them when a checkbox changes.
const splitInColumns = (families) => {
    const rowCount = (family) =>
        family.types.length + (family.startSetting ? 1 : 0)
    const half = families.reduce((sum, family) => sum + rowCount(family), 0) / 2
    const columns = [[], []]
    let rows = 0

    families.forEach((family) => {
        columns[rows < half ? 0 : 1].push(family)
        rows += rowCount(family)
    })
    return columns
}

const Availability = ({
    families,
    enabled,
    settings,
    canRename,
    onToggle,
    onRename,
}) => (
    <>
        <div className={styles.columns}>
            {splitInColumns(families).map((column, index) => (
                <div key={index} className={styles.column}>
                    {column.map((family) => (
                        <div
                            key={family.id}
                            role="group"
                            aria-label={family.label}
                            className={
                                hasEnabledType(family, enabled)
                                    ? styles.familyEnabled
                                    : styles.family
                            }
                        >
                            {family.types.map((type) => (
                                <TypeRow
                                    key={type.name}
                                    type={type}
                                    checked={enabled.has(type.name)}
                                    canRename={canRename}
                                    onToggle={() => onToggle(family, type.name)}
                                    onRename={() => onRename(type.name)}
                                />
                            ))}
                            <RelativeStart
                                family={family}
                                enabled={enabled}
                                settings={settings}
                            />
                        </div>
                    ))}
                </div>
            ))}
        </div>
        <DefaultRelativePeriod
            families={families}
            enabled={enabled}
            settings={settings}
        />
    </>
)

Availability.propTypes = {
    enabled: PropTypes.instanceOf(Set).isRequired,
    families: PropTypes.array.isRequired,
    settings: PropTypes.object.isRequired,
    onRename: PropTypes.func.isRequired,
    onToggle: PropTypes.func.isRequired,
    canRename: PropTypes.bool,
}

export default Availability
