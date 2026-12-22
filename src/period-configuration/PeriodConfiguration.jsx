import { useConfig, useDataEngine, useDataQuery } from '@dhis2/app-runtime'
import i18n from '@dhis2/d2-i18n'
import {
    CenteredContent,
    CircularLoader,
    NoticeBox,
    Tab,
    TabBar,
} from '@dhis2/ui'
import React, { useEffect, useReducer, useRef, useState } from 'react'
import settingsActions from '../settingsActions.js'
import settingsStore from '../settingsStore.js'
import Availability from './Availability.jsx'
import DisplayNames from './DisplayNames.jsx'
import styles from './PeriodConfiguration.module.css'
import { buildFamilies, getRelativeStart } from './periodFamilies.js'

/**
 * Period configuration for analytics apps, for DHIS2 2.44 and later: which
 * period types are available, which period type relative weeks and financial
 * years follow, and custom names (with translations) for period types and
 * relative periods.
 *
 * Earlier versions use ../period-types and the dropdowns in settingsKeyMapping.
 */

const query = {
    periodTypes: {
        resource: 'periodTypes',
        params: {
            fields: 'name,defaultName,label,translations,relativePeriods',
        },
    },
    enabled: {
        resource: 'configuration/dataOutputPeriodTypes',
        params: { fields: 'name' },
    },
    me: {
        resource: 'me',
        params: { fields: 'authorities' },
    },
}

const showSaved = () =>
    settingsActions.showSnackbarMessage(i18n.t('Settings updated'))

const showNotSaved = () =>
    settingsActions.showSnackbarMessage(
        i18n.t(
            'There was a problem updating settings. Changes have not been saved.'
        )
    )

// The store keeps one object and changes it in place, so re-render on every change.
const useSettings = () => {
    const [, update] = useReducer((count) => count + 1, 0)

    useEffect(() => {
        const subscription = settingsStore.subscribe(update)
        return () => subscription.unsubscribe()
    }, [])

    return settingsStore.state
}

const PeriodConfiguration = () => {
    const { baseUrl, apiVersion } = useConfig()
    const engine = useDataEngine()
    const settings = useSettings()
    const { data, error, refetch } = useDataQuery(query)
    const [tab, setTab] = useState('availability')
    // The period type to rename when display names opens from a rename button
    const [renaming, setRenaming] = useState(null)
    // Shown from the moment a checkbox changes, without waiting for the save
    const [changedEnabled, setChangedEnabled] = useState(null)
    const saveQueue = useRef(Promise.resolve())

    // A failed refetch leaves what is already shown
    if (!data) {
        return error ? (
            <NoticeBox error title={i18n.t('Could not load period settings')}>
                {error.message}
            </NoticeBox>
        ) : (
            <CenteredContent>
                <CircularLoader small />
            </CenteredContent>
        )
    }

    const families = buildFamilies(data.periodTypes.periodTypes)
    const enabled =
        changedEnabled ?? new Set(data.enabled.map(({ name }) => name))

    // Not with the data engine: it sends configuration as text, and this one has to be JSON
    const saveEnabled = async (names) => {
        const response = await fetch(
            `${baseUrl}/api/${apiVersion}/configuration/dataOutputPeriodTypes`,
            {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    // An expired session then answers with an error, not a login page
                    'X-Requested-With': 'XMLHttpRequest',
                },
                credentials: 'include',
                body: JSON.stringify(names.map((name) => ({ name }))),
            }
        )
        if (!response.ok) {
            throw new Error(response.statusText)
        }
    }

    const toggleType = (family, name) => {
        const next = new Set(enabled)
        if (!next.delete(name)) {
            next.add(name)
        }
        setChangedEnabled(next)

        // One at a time, so the last change is the one the server keeps
        saveQueue.current = saveQueue.current
            .then(() => saveEnabled([...next]))
            .then(showSaved, async () => {
                showNotSaved()
                await refetch()
                // Back to what the server has, unless a later change is on its way there
                setChangedEnabled((current) =>
                    current === next ? null : current
                )
            })

        // When only one period type is left for relative periods to follow, follow it
        const start = getRelativeStart(family, next, settings)
        if (start && !start.valid && start.options.length === 1) {
            const { value } = start.options[0]
            // In the store right away, as saveKey gets to it later: without
            // this the warning shows for a moment
            settingsStore.state[start.key] = value
            settingsActions.saveKey(start.key, value)
        }
    }

    const save = async (mutations) => {
        try {
            for (const mutation of mutations) {
                await engine.mutate({ ...mutation, type: 'update' })
            }
            showSaved()
        } catch (error) {
            showNotSaved()
            throw error
        } finally {
            await refetch()
        }
    }

    const translationsMutation = ({ resource, name }, translations) => ({
        resource: `${resource}/${name}/translations`,
        data: { translations },
    })

    const saveLabel = (item, label) =>
        save([
            // Translations are of the custom name, so they go when it goes.
            // First, so that a failure cannot leave them behind without a name.
            ...(!label && item.translations?.length
                ? [translationsMutation(item, [])]
                : []),
            { resource: item.resource, data: { name: item.name, label } },
        ])

    const saveTranslations = (item, translations) =>
        save([translationsMutation(item, translations)])

    const openTab = (nextTab, typeToRename = null) => {
        setRenaming(typeToRename)
        setTab(nextTab)
    }

    // Names are saved to endpoints that require the ALL authority
    const canEditNames = data.me.authorities.includes('ALL')

    return (
        <div className={styles.wrapper}>
            <TabBar>
                <Tab
                    selected={tab === 'availability'}
                    onClick={() => openTab('availability')}
                >
                    {i18n.t('Availability for analysis')}
                </Tab>
                <Tab
                    selected={tab === 'names'}
                    onClick={() => openTab('names')}
                >
                    {i18n.t('Display names')}
                </Tab>
            </TabBar>
            <div className={styles.tabContent}>
                {tab === 'availability' ? (
                    <Availability
                        families={families}
                        enabled={enabled}
                        settings={settings}
                        canRename={canEditNames}
                        onToggle={toggleType}
                        onRename={(name) => openTab('names', name)}
                    />
                ) : (
                    <DisplayNames
                        families={families}
                        enabled={enabled}
                        settings={settings}
                        canEdit={canEditNames}
                        renaming={renaming}
                        onSaveLabel={saveLabel}
                        onSaveTranslations={saveTranslations}
                    />
                )}
            </div>
        </div>
    )
}

export default PeriodConfiguration
