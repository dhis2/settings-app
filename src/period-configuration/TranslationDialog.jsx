import i18n from '@dhis2/d2-i18n'
import {
    Button,
    ButtonStrip,
    InputField,
    Modal,
    ModalActions,
    ModalContent,
    ModalTitle,
    SingleSelectField,
    SingleSelectOption,
} from '@dhis2/ui'
import PropTypes from 'prop-types'
import React, { useState } from 'react'
import configOptionStore from '../configOptionStore.js'
import styles from './PeriodConfiguration.module.css'
import { getName } from './periodFamilies.js'

// Translations of the name of a period type or relative period
const TranslationDialog = ({ item, onSave, onClose }) => {
    // By locale, as the server can list a locale more than once
    const localeNames = new Map(
        configOptionStore
            .getState()
            .dbLocales.map(({ id, displayName }) => [id, displayName])
    )
    const [values, setValues] = useState(() =>
        Object.fromEntries(
            (item.translations ?? []).map(({ locale, value }) => [
                locale,
                value,
            ])
        )
    )
    const [added, setAdded] = useState(null)
    const [saving, setSaving] = useState(false)

    const save = async () => {
        setSaving(true)
        try {
            await onSave(
                Object.entries(values)
                    .filter(([, value]) => value.trim())
                    .map(([locale, value]) => ({
                        locale,
                        property: 'NAME',
                        value: value.trim(),
                    }))
            )
            onClose()
        } catch (error) {
            setSaving(false)
        }
    }

    return (
        <Modal position="middle" onClose={onClose}>
            <ModalTitle>
                {i18n.t('Translate {{name}}', {
                    name: getName(item),
                    interpolation: { escapeValue: false },
                })}
            </ModalTitle>
            <ModalContent>
                <div className={styles.translations}>
                    {Object.keys(values).map((locale) => (
                        <InputField
                            key={locale}
                            dense
                            label={localeNames.get(locale) ?? locale}
                            value={values[locale]}
                            initialFocus={locale === added}
                            onChange={({ value }) =>
                                setValues({ ...values, [locale]: value ?? '' })
                            }
                        />
                    ))}
                    <SingleSelectField
                        dense
                        filterable
                        noMatchText={i18n.t('No languages found')}
                        label={i18n.t('Add a language')}
                        helpText={i18n.t(
                            'A translation that is left empty is removed.'
                        )}
                        selected=""
                        onChange={({ selected }) => {
                            setValues({ ...values, [selected]: '' })
                            setAdded(selected)
                        }}
                    >
                        {[...localeNames]
                            .filter(([id]) => !(id in values))
                            .map(([id, displayName]) => (
                                <SingleSelectOption
                                    key={id}
                                    value={id}
                                    label={displayName}
                                />
                            ))}
                    </SingleSelectField>
                </div>
            </ModalContent>
            <ModalActions>
                <ButtonStrip end>
                    <Button onClick={onClose}>{i18n.t('Cancel')}</Button>
                    <Button primary loading={saving} onClick={save}>
                        {i18n.t('Save translations')}
                    </Button>
                </ButtonStrip>
            </ModalActions>
        </Modal>
    )
}

TranslationDialog.propTypes = {
    item: PropTypes.object.isRequired,
    onClose: PropTypes.func.isRequired,
    onSave: PropTypes.func.isRequired,
}

export default TranslationDialog
