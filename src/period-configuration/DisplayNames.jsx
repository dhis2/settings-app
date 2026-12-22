import i18n from '@dhis2/d2-i18n'
import {
    Button,
    Checkbox,
    IconChevronDown16,
    IconChevronRight16,
    IconTranslate16,
    Input,
    NoticeBox,
} from '@dhis2/ui'
import PropTypes from 'prop-types'
import React, { useState } from 'react'
import styles from './PeriodConfiguration.module.css'
import { hasRelativePeriods } from './periodFamilies.js'
import TranslationDialog from './TranslationDialog.jsx'

const inputId = (item) => `period-name-${item.name}`

// Custom names are what is translated here. The server also shows translations
// that have no custom name, so those stay within reach.
const hasTranslatableName = (item) =>
    Boolean(item.label || item.translations?.length)

// The server refuses longer names
const MAX_NAME_LENGTH = 230

// Saves when the field is left or on Enter. Escape brings back the saved name.
const NameInput = ({ item, disabled, initialFocus, onSave }) => {
    const saved = item.label ?? ''
    // What is being typed, until it is saved
    const [draft, setDraft] = useState(null)
    const [failed, setFailed] = useState(false)

    const save = async () => {
        const label = (draft ?? saved).trim()

        setFailed(false)
        try {
            if (label !== saved) {
                await onSave(label)
            }
            // Unless typing went on while it was saved
            setDraft((current) => (current === draft ? null : current))
        } catch (error) {
            // What was typed stays in the field, to try again or change
            setFailed(true)
        }
    }

    return (
        <Input
            dense
            name={inputId(item)}
            value={draft ?? saved}
            error={failed}
            disabled={disabled}
            initialFocus={initialFocus}
            onChange={({ value }) => {
                setDraft((value ?? '').slice(0, MAX_NAME_LENGTH))
                setFailed(false)
            }}
            onBlur={save}
            onKeyDown={(_, event) => {
                if (event.key === 'Enter') {
                    event.target.blur()
                }
                if (event.key === 'Escape') {
                    setDraft(null)
                    setFailed(false)
                }
            }}
        />
    )
}

NameInput.propTypes = {
    item: PropTypes.object.isRequired,
    onSave: PropTypes.func.isRequired,
    disabled: PropTypes.bool,
    initialFocus: PropTypes.bool,
}

const DisplayNames = ({
    families,
    enabled,
    settings,
    canEdit,
    renaming,
    onSaveLabel,
    onSaveTranslations,
}) => {
    const [showUnavailable, setShowUnavailable] = useState(false)
    const [translating, setTranslating] = useState(null)
    // Families start closed, except the one a rename button led to
    const [open, setOpen] = useState(
        () =>
            new Set(
                families
                    .filter(({ types }) =>
                        types.some((type) => type.name === renaming)
                    )
                    .map((family) => family.id)
            )
    )

    const toggleFamily = (id) => {
        const next = new Set(open)
        if (!next.delete(id)) {
            next.add(id)
        }
        setOpen(next)
    }

    return (
        <>
            {!canEdit && (
                <div className={styles.notice}>
                    <NoticeBox>
                        {i18n.t(
                            'Only users with the ALL authority can change display names.'
                        )}
                    </NoticeBox>
                </div>
            )}
            <p className={styles.description}>
                {i18n.t(
                    'Give a period a custom name to show that name in analytics apps. Custom names can be translated.'
                )}
            </p>
            <Checkbox
                dense
                label={i18n.t('Show unavailable periods')}
                checked={showUnavailable}
                onChange={({ checked }) => setShowUnavailable(checked)}
            />
            <div className={styles.names}>
                {families.map((family) => {
                    const relativeAvailable = hasRelativePeriods(
                        family,
                        enabled,
                        settings
                    )
                    const rows = [
                        ...family.types.map((item) => ({
                            item,
                            available: enabled.has(item.name),
                        })),
                        ...family.relativePeriods.map((item) => ({
                            item,
                            available: relativeAvailable,
                            relative: true,
                        })),
                    ].filter(({ available }) => available || showUnavailable)
                    const renamedCount = rows.filter(
                        ({ item }) => item.label
                    ).length
                    const isOpen = open.has(family.id)

                    if (rows.length === 0) {
                        return null
                    }

                    return (
                        <div key={family.id} className={styles.nameFamily}>
                            <button
                                type="button"
                                className={styles.familyToggle}
                                aria-expanded={isOpen}
                                onClick={() => toggleFamily(family.id)}
                            >
                                {isOpen ? (
                                    <IconChevronDown16 />
                                ) : (
                                    <IconChevronRight16 />
                                )}
                                {family.label}
                                {renamedCount > 0 && (
                                    <span className={styles.renamedCount}>
                                        {i18n.t('{{number}} renamed', {
                                            number: renamedCount,
                                        })}
                                    </span>
                                )}
                            </button>
                            {isOpen &&
                                rows.map(({ item, available, relative }) => (
                                    <div
                                        key={item.name}
                                        className={
                                            item.label
                                                ? styles.nameRowRenamed
                                                : styles.nameRow
                                        }
                                    >
                                        <label
                                            htmlFor={inputId(item)}
                                            className={
                                                relative
                                                    ? styles.relativeName
                                                    : undefined
                                            }
                                        >
                                            {item.defaultName}
                                            {!available && (
                                                <span
                                                    className={
                                                        styles.unavailable
                                                    }
                                                >
                                                    {i18n.t('Not available')}
                                                </span>
                                            )}
                                        </label>
                                        <NameInput
                                            item={item}
                                            disabled={!canEdit}
                                            initialFocus={
                                                item.name === renaming
                                            }
                                            onSave={(label) =>
                                                onSaveLabel(item, label)
                                            }
                                        />
                                        {canEdit &&
                                            hasTranslatableName(item) && (
                                                <Button
                                                    small
                                                    icon={<IconTranslate16 />}
                                                    title={i18n.t('Translate')}
                                                    onClick={() =>
                                                        setTranslating(item)
                                                    }
                                                >
                                                    {item.translations
                                                        ?.length || null}
                                                </Button>
                                            )}
                                    </div>
                                ))}
                        </div>
                    )
                })}
            </div>
            {translating && (
                <TranslationDialog
                    item={translating}
                    onSave={(translations) =>
                        onSaveTranslations(translating, translations)
                    }
                    onClose={() => setTranslating(null)}
                />
            )}
        </>
    )
}

DisplayNames.propTypes = {
    enabled: PropTypes.instanceOf(Set).isRequired,
    families: PropTypes.array.isRequired,
    settings: PropTypes.object.isRequired,
    onSaveLabel: PropTypes.func.isRequired,
    onSaveTranslations: PropTypes.func.isRequired,
    canEdit: PropTypes.bool,
    renaming: PropTypes.string,
}

export default DisplayNames
