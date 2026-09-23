/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import * as chai from 'chai';
import chaiAsPromised from 'chai-as-promised';
import { SessionAPIClient } from '../../../api-client/session/Session';
import { DefaultColumnConfiguration } from '../../../model/configuration/DefaultColumnConfiguration';
import { FilterCriteria } from '../../../model/FilterCriteria';
import { FilterDataType } from '../../../model/FilterDataType';
import { FilterType } from '../../../model/FilterType';
import { KIXObjectProperty } from '../../../model/kix/KIXObjectProperty';
import { ObjectPropertyValue } from '../../../model/ObjectPropertyValue';
import { KIXObjectService } from '../../base-components/webapp/core/KIXObjectService';
import { LabelService } from '../../base-components/webapp/core/LabelService';
import { DynamicFieldTypes } from '../../dynamic-fields/model/DynamicFieldTypes';
import { TableFactoryService } from '../../table/webapp/core/factory/TableFactoryService';
import { TicketProperty } from '../../ticket/model/TicketProperty';
import { SearchCache } from '../model/SearchCache';
import { SearchOperator } from '../model/SearchOperator';
import { SearchProperty } from '../model/SearchProperty';
import { SearchDefinition } from '../webapp/core/SearchDefinition';

chai.use(chaiAsPromised);
const expect = chai.expect;

// ============================================================================
// Test-Subklasse (SearchDefinition ist abstrakt)
// ============================================================================

class TestSearchDefinition extends SearchDefinition { }

// ============================================================================
// Suite
// ============================================================================

describe('SearchDefinition', () => {

    // Original-Referenzen fuer die Wiederherstellung
    const originals = {
        labelServiceGetInstance: LabelService.getInstance,
        kixGetSortOrder: KIXObjectService.getSortOrder,
        kixGetDynamicFieldName: KIXObjectService.getDynamicFieldName,
        kixLoadDynamicField: KIXObjectService.loadDynamicField,
        tableFactoryGetInstance: TableFactoryService.getInstance,
        sessionCheckPermissions: SessionAPIClient.checkPermissions
    };

    // Aufgezeichnete Aufrufe
    let checkPermissionsCalls: any[][];
    let checkPermissionsResult: boolean;
    let loadDynamicFieldResult: any;
    let tableFactory: any;

    beforeEach(() => {
        checkPermissionsCalls = [];
        checkPermissionsResult = true;
        loadDynamicFieldResult = null;
        tableFactory = null;

        LabelService.getInstance = (() => ({
            getPropertyValueDisplayText: async (
                objectType: string, property: string, value: any
            ) => `display-${objectType}-${property}-${value}`
        })) as any;

        KIXObjectService.getSortOrder = (async (
            attribute: string, descending: boolean, type: string
        ) => (attribute ? `${type}.${attribute}:${descending ? 'down' : 'up'}` : undefined)) as any;

        // Default: keine DynamicField-Properties
        KIXObjectService.loadDynamicField = (async () => loadDynamicFieldResult) as any;

        TableFactoryService.getInstance = (() => ({
            getTableFactory: () => tableFactory
        })) as any;

        SessionAPIClient.checkPermissions = (async (...args: any[]) => {
            checkPermissionsCalls.push(args);
            return checkPermissionsResult;
        }) as any;
    });

    after(() => {
        LabelService.getInstance = originals.labelServiceGetInstance;
        KIXObjectService.getSortOrder = originals.kixGetSortOrder;
        KIXObjectService.getDynamicFieldName = originals.kixGetDynamicFieldName;
        KIXObjectService.loadDynamicField = originals.kixLoadDynamicField;
        TableFactoryService.getInstance = originals.tableFactoryGetInstance;
        SessionAPIClient.checkPermissions = originals.sessionCheckPermissions;
    });

    // ========================================================================
    // Konstruktor / extendedDefinitions
    // ========================================================================

    describe('Konstruktor und addExtendedDefinitions', () => {

        it('setzt den objectType', () => {
            const definition = new TestSearchDefinition('Ticket');
            expect(definition.objectType).to.equal('Ticket');
        });

        it('erweiterte Definitionen werden gesammelt', () => {
            const definition = new TestSearchDefinition('Ticket');
            const extended = new TestSearchDefinition('Ticket');

            definition.addExtendedDefinitions(extended);

            expect((definition as any).extendedDefinitions).to.have.lengthOf(1);
            expect((definition as any).extendedDefinitions[0]).to.equal(extended);
        });
    });

    // ========================================================================
    // getProperties
    // ========================================================================

    describe('getProperties', () => {

        it('delegiert an den FormManager', async () => {
            const definition = new TestSearchDefinition('Ticket');
            const expected: Array<[string, string]> = [['Title', 'Titel']];
            definition.formManager = {
                getProperties: async () => expected
            } as any;

            const result = await definition.getProperties();

            expect(result).to.deep.equal(expected);
        });
    });

    // ========================================================================
    // getDisplaySearchValue
    // ========================================================================

    describe('getDisplaySearchValue', () => {

        it('nutzt den LabelService-Fallback, wenn keine erweiterte Definition liefert', async () => {
            const definition = new TestSearchDefinition('Ticket');

            const result = await definition.getDisplaySearchValue(
                'QueueID', [], 5, FilterDataType.NUMERIC
            );

            expect(result).to.equal('display-Ticket-QueueID-5');
        });

        it('bevorzugt den Wert einer erweiterten Definition', async () => {
            const definition = new TestSearchDefinition('Ticket');
            const extended = new TestSearchDefinition('Ticket');
            extended.getDisplaySearchValue = async () => 'erweiterter-wert';
            definition.addExtendedDefinitions(extended);

            const result = await definition.getDisplaySearchValue(
                'QueueID', [], 5, FilterDataType.NUMERIC
            );

            expect(result).to.equal('erweiterter-wert');
        });

        it('die letzte liefernde erweiterte Definition gewinnt', async () => {
            const definition = new TestSearchDefinition('Ticket');
            const extended1 = new TestSearchDefinition('Ticket');
            extended1.getDisplaySearchValue = async () => 'wert-1';
            const extended2 = new TestSearchDefinition('Ticket');
            extended2.getDisplaySearchValue = async () => 'wert-2';

            definition.addExtendedDefinitions(extended1);
            definition.addExtendedDefinitions(extended2);

            const result = await definition.getDisplaySearchValue(
                'QueueID', [], 5, FilterDataType.NUMERIC
            );

            expect(result).to.equal('wert-2');
        });

        it('liefert undefined, wenn erweiterte Definitionen nichts liefern und '
            + 'der LabelService undefined zurueckgibt', async () => {
                LabelService.getInstance = (() => ({
                    getPropertyValueDisplayText: async () => undefined
                })) as any;
                const definition = new TestSearchDefinition('Ticket');

                const result = await definition.getDisplaySearchValue(
                    'QueueID', [], 5, FilterDataType.NUMERIC
                );

                expect(result).to.equal(undefined);
            });
    });

    // ========================================================================
    // searchValues
    // ========================================================================

    describe('searchValues', () => {

        it('liefert per Default ein leeres Array', async () => {
            const definition = new TestSearchDefinition('Ticket');

            const result = await definition.searchValues('QueueID', [], 'suche', 10);

            expect(result).to.deep.equal([]);
        });
    });

    // ========================================================================
    // getLoadingOptions
    // ========================================================================

    describe('getLoadingOptions', () => {

        it('uebernimmt Criteria/Limit und setzt nicht DynamicFields-Include', async () => {
            const definition = new TestSearchDefinition('Ticket');
            const criteria = [
                new FilterCriteria('Title', SearchOperator.CONTAINS,
                    FilterDataType.STRING, FilterType.AND, 'test')
            ];

            const dynamicFieldFilters = definition.getDFNamesByCriteria(criteria);
            const options = await definition.getLoadingOptions(
                criteria, 25, null, null, dynamicFieldFilters
            );

            expect(options.filter).to.deep.equal(criteria);
            expect(options.limit).to.equal(25);
            expect(options.includes).to.not.contain(KIXObjectProperty.DYNAMIC_FIELDS);
            expect(options.sortOrder).to.equal(undefined);
        });

        it('uebernimmt Criteria/Limit und hat DynamicFields-Include', async () => {
            const definition = new TestSearchDefinition('Ticket');
            const criteria = [
                new FilterCriteria('Title', SearchOperator.CONTAINS,
                    FilterDataType.STRING, FilterType.AND, 'test'),
                new FilterCriteria('DynamicFields.PlannedEffort', SearchOperator.CONTAINS,
                    FilterDataType.STRING, FilterType.AND, 'test')
            ];

            const dynamicFieldFilters = definition.getDFNamesByCriteria(criteria);
            const options = await definition.getLoadingOptions(
                criteria, 25, null, null, dynamicFieldFilters
            );

            expect(options.filter).to.deep.equal(criteria);
            expect(options.limit).to.equal(25);
            expect(options.includes).to.deep.equal([KIXObjectProperty.DYNAMIC_FIELDS]);
            expect(options.sortOrder).to.equal(undefined);
        });

        it('setzt die sortOrder aus Attribut und Richtung', async () => {
            const definition = new TestSearchDefinition('Ticket');

            const options = await definition.getLoadingOptions([], 10, 'Title', true);

            expect(options.sortOrder).to.equal('Ticket.Title:down');
        });

        it('setzt sortOrder aufsteigend bei sortDescending=false', async () => {
            const definition = new TestSearchDefinition('Ticket');

            const options = await definition.getLoadingOptions([], 10, 'Created', false);

            expect(options.sortOrder).to.equal('Ticket.Created:up');
        });
    });

    // ========================================================================
    // prepareFormFilterCriteria
    // ========================================================================

    describe('prepareFormFilterCriteria', () => {

        it('filtert leere Werte heraus (allowEmptyValue=false)', async () => {
            const definition = new TestSearchDefinition('Ticket');
            const criteria = [
                new FilterCriteria('A', SearchOperator.EQUALS,
                    FilterDataType.STRING, FilterType.AND, 'wert'),
                new FilterCriteria('B', SearchOperator.EQUALS,
                    FilterDataType.STRING, FilterType.AND, ''),
                new FilterCriteria('C', SearchOperator.EQUALS,
                    FilterDataType.STRING, FilterType.AND, null),
                new FilterCriteria('D', SearchOperator.IN,
                    FilterDataType.STRING, FilterType.AND, [])
            ];

            const result = await definition.prepareFormFilterCriteria(criteria, true, false);

            expect(result).to.have.lengthOf(1);
            expect(result[0].property).to.equal('A');
        });

        it('behält leere Werte bei allowEmptyValue=true', async () => {
            const definition = new TestSearchDefinition('Ticket');
            const criteria = [
                new FilterCriteria('A', SearchOperator.EQUALS,
                    FilterDataType.STRING, FilterType.AND, ''),
                new FilterCriteria('B', SearchOperator.IN,
                    FilterDataType.STRING, FilterType.AND, [])
            ];

            const result = await definition.prepareFormFilterCriteria(criteria, true, true);

            expect(result).to.have.lengthOf(2);
        });

        it('mappt ein Date-DynamicField auf FilterDataType.DATE', async () => {
            KIXObjectService.getDynamicFieldName = ((property: string) =>
                property.startsWith('DynamicFields.') ? property.split('.')[1] : undefined) as any;
            loadDynamicFieldResult = { Name: 'MeinDate', FieldType: DynamicFieldTypes.DATE };

            const definition = new TestSearchDefinition('Ticket');
            const criteria = [
                new FilterCriteria('DynamicFields.MeinDate', SearchOperator.EQUALS,
                    FilterDataType.STRING, FilterType.AND, '2026-08-25')
            ];

            const result = await definition.prepareFormFilterCriteria(criteria, true, false);

            expect(result).to.have.lengthOf(1);
            expect(result[0].type).to.equal(FilterDataType.DATE);
        });

        it('mappt ein DateTime-DynamicField auf FilterDataType.DATETIME', async () => {
            KIXObjectService.getDynamicFieldName = ((property: string) =>
                property.startsWith('DynamicFields.') ? property.split('.')[1] : undefined) as any;
            loadDynamicFieldResult = { Name: 'MeinDateTime', FieldType: DynamicFieldTypes.DATE_TIME };

            const definition = new TestSearchDefinition('Ticket');
            const criteria = [
                new FilterCriteria('DynamicFields.MeinDateTime', SearchOperator.EQUALS,
                    FilterDataType.STRING, FilterType.AND, '2026-08-25 10:00:00')
            ];

            const result = await definition.prepareFormFilterCriteria(criteria, true, false);

            expect(result[0].type).to.equal(FilterDataType.DATETIME);
        });

        it('laesst den Typ unveraendert bei einem Text-DynamicField', async () => {
            KIXObjectService.getDynamicFieldName = ((property: string) =>
                property.startsWith('DynamicFields.') ? property.split('.')[1] : undefined) as any;
            loadDynamicFieldResult = { Name: 'MeinText', FieldType: DynamicFieldTypes.TEXT };

            const definition = new TestSearchDefinition('Ticket');
            const criteria = [
                new FilterCriteria('DynamicFields.MeinText', SearchOperator.CONTAINS,
                    FilterDataType.STRING, FilterType.AND, 'wert')
            ];

            const result = await definition.prepareFormFilterCriteria(criteria, true, false);

            expect(result[0].type).to.equal(FilterDataType.STRING);
        });

        it('laesst den Typ unveraendert, wenn das DF nicht ladbar ist', async () => {
            KIXObjectService.getDynamicFieldName = ((property: string) =>
                property.startsWith('DynamicFields.') ? property.split('.')[1] : undefined) as any;
            loadDynamicFieldResult = null;

            const definition = new TestSearchDefinition('Ticket');
            const criteria = [
                new FilterCriteria('DynamicFields.Unbekannt', SearchOperator.EQUALS,
                    FilterDataType.STRING, FilterType.AND, 'wert')
            ];

            const result = await definition.prepareFormFilterCriteria(criteria, true, false);

            expect(result[0].type).to.equal(FilterDataType.STRING);
        });

        it('delegiert an erweiterte Definitionen', async () => {
            const definition = new TestSearchDefinition('Ticket');
            let extendedCalledWith: FilterCriteria[] | undefined;
            const extended = new TestSearchDefinition('Ticket');
            extended.prepareFormFilterCriteria = async (criteria: FilterCriteria[]) => {
                extendedCalledWith = criteria;
                return criteria;
            };
            definition.addExtendedDefinitions(extended);

            const criteria = [
                new FilterCriteria('A', SearchOperator.EQUALS,
                    FilterDataType.STRING, FilterType.AND, 'wert')
            ];

            await definition.prepareFormFilterCriteria(criteria, true, false);

            expect(extendedCalledWith).to.not.equal(undefined);
            expect(extendedCalledWith).to.have.lengthOf(1);
        });
    });

    // ========================================================================
    // prepareSearchFormValue
    // ========================================================================

    describe('prepareSearchFormValue', () => {

        it('nutzt EQUALS und STRING fuer einen Skalarwert', async () => {
            const definition = new TestSearchDefinition('Ticket');

            const result = await definition.prepareSearchFormValue('Title', 'wert');

            expect(result).to.have.lengthOf(1);
            expect(result[0].property).to.equal('Title');
            expect(result[0].operator).to.equal(SearchOperator.EQUALS);
            expect(result[0].type).to.equal(FilterDataType.STRING);
            expect(result[0].filterType).to.equal(FilterType.AND);
            expect(result[0].value).to.equal('wert');
        });

        it('nutzt IN fuer einen Array-Wert', async () => {
            const definition = new TestSearchDefinition('Ticket');

            const result = await definition.prepareSearchFormValue('QueueID', [1, 2, 3]);

            expect(result[0].operator).to.equal(SearchOperator.IN);
            expect(result[0].value).to.deep.equal([1, 2, 3]);
        });

        it('nutzt DATE fuer ein Date-DynamicField', async () => {
            KIXObjectService.getDynamicFieldName = ((property: string) =>
                property.startsWith('DynamicFields.') ? property.split('.')[1] : undefined) as any;
            loadDynamicFieldResult = { Name: 'MeinDate', FieldType: DynamicFieldTypes.DATE };

            const definition = new TestSearchDefinition('Ticket');

            const result = await definition.prepareSearchFormValue(
                'DynamicFields.MeinDate', '2026-08-25'
            );

            expect(result[0].type).to.equal(FilterDataType.DATE);
            expect(result[0].operator).to.equal(SearchOperator.EQUALS);
        });

        it('nutzt DATETIME fuer ein DateTime-DynamicField', async () => {
            KIXObjectService.getDynamicFieldName = ((property: string) =>
                property.startsWith('DynamicFields.') ? property.split('.')[1] : undefined) as any;
            loadDynamicFieldResult = { Name: 'MeinDateTime', FieldType: DynamicFieldTypes.DATE_TIME };

            const definition = new TestSearchDefinition('Ticket');

            const result = await definition.prepareSearchFormValue(
                'DynamicFields.MeinDateTime', ['2026-08-25 10:00:00']
            );

            expect(result[0].type).to.equal(FilterDataType.DATETIME);
            expect(result[0].operator).to.equal(SearchOperator.IN);
        });

        it('faellt auf STRING zurueck, wenn das DF nicht ladbar ist', async () => {
            KIXObjectService.getDynamicFieldName = ((property: string) =>
                property.startsWith('DynamicFields.') ? property.split('.')[1] : undefined) as any;
            loadDynamicFieldResult = null;

            const definition = new TestSearchDefinition('Ticket');

            const result = await definition.prepareSearchFormValue('DynamicFields.X', 'wert');

            expect(result[0].type).to.equal(FilterDataType.STRING);
        });
    });

    // ========================================================================
    // getTableColumnConfigurations / getTableColumnConfiguration
    // ========================================================================

    describe('getTableColumnConfigurations', () => {

        function buildCache(criteria: FilterCriteria[]): SearchCache {
            return new SearchCache('cache-1', 'TestSearchContext', 'Ticket', criteria, [], null);
        }

        it('uebersetzt Criteria in Spalten (ohne TableFactory -> DefaultColumnConfiguration)', async () => {
            const definition = new TestSearchDefinition('Ticket');
            const cache = buildCache([
                new FilterCriteria('Title', SearchOperator.CONTAINS,
                    FilterDataType.STRING, FilterType.AND, 'test'),
                new FilterCriteria('QueueID', SearchOperator.IN,
                    FilterDataType.NUMERIC, FilterType.AND, [1])
            ]);

            const columns = await definition.getTableColumnConfigurations(cache);

            expect(columns).to.have.lengthOf(2);
            expect(columns[0]).to.be.instanceOf(DefaultColumnConfiguration);
            expect(columns[0].property).to.equal('Title');
            expect(columns[1].property).to.equal('QueueID');
        });

        it('schliesst FULLTEXT, CloseTime und LastChangeTime aus', async () => {
            const definition = new TestSearchDefinition('Ticket');
            const cache = buildCache([
                new FilterCriteria(SearchProperty.FULLTEXT, SearchOperator.LIKE,
                    FilterDataType.STRING, FilterType.AND, 'suche'),
                new FilterCriteria(TicketProperty.CLOSE_TIME, SearchOperator.GREATER_THAN,
                    FilterDataType.DATETIME, FilterType.AND, '-30d'),
                new FilterCriteria(TicketProperty.LAST_CHANGE_TIME, SearchOperator.GREATER_THAN,
                    FilterDataType.DATETIME, FilterType.AND, '-7d'),
                new FilterCriteria('Title', SearchOperator.CONTAINS,
                    FilterDataType.STRING, FilterType.AND, 'test')
            ]);

            const columns = await definition.getTableColumnConfigurations(cache);

            expect(columns).to.have.lengthOf(1);
            expect(columns[0].property).to.equal('Title');
        });

        it('liefert leere Spalten bei einem Cache ohne Criteria', async () => {
            const definition = new TestSearchDefinition('Ticket');

            const columns = await definition.getTableColumnConfigurations(buildCache([]));

            expect(columns).to.deep.equal([]);
        });
    });

    describe('getTableColumnConfiguration', () => {

        it('nutzt die TableFactory, wenn eine registriert ist', async () => {
            tableFactory = {
                getDefaultColumnConfiguration: (property: string) => ({
                    property, fromFactory: true
                })
            };

            const definition = new TestSearchDefinition('Ticket');
            const columns = await definition.getTableColumnConfiguration([['Title', 'test']]);

            expect(columns).to.have.lengthOf(1);
            expect((columns[0] as any).fromFactory).to.equal(true);
            expect(columns[0].property).to.equal('Title');
        });

        it('faellt auf DefaultColumnConfiguration zurueck ohne TableFactory', async () => {
            const definition = new TestSearchDefinition('Ticket');
            const columns = await definition.getTableColumnConfiguration([
                ['Title', 'test'],
                ['QueueID', 1]
            ]);

            expect(columns).to.have.lengthOf(2);
            expect(columns[0]).to.be.instanceOf(DefaultColumnConfiguration);
            expect(columns[0].property).to.equal('Title');
            expect(columns[1].property).to.equal('QueueID');
        });

        it('liefert leere Spalten bei leerem Parameter', async () => {
            const definition = new TestSearchDefinition('Ticket');

            const columns = await definition.getTableColumnConfiguration([]);

            expect(columns).to.deep.equal([]);
        });
    });

    // ========================================================================
    // checkReadPermissions (protected - Zugriff ueber Subklasse)
    // ========================================================================

    describe('checkReadPermissions', () => {

        /** Subklasse, die die protected-Methode oeffentlich macht */
        class PermissionTestDefinition extends SearchDefinition {
            public testCheckReadPermissions(resource: string): Promise<boolean> {
                return this.checkReadPermissions(resource);
            }
        }

        it('liefert das Permission-Ergebnis und cached es pro Resource', async () => {
            checkPermissionsResult = true;
            const definition = new PermissionTestDefinition('Ticket');

            const first = await definition.testCheckReadPermissions('tickets');
            const second = await definition.testCheckReadPermissions('tickets');

            expect(first).to.equal(true);
            expect(second).to.equal(true);
            // SessionAPIClient wird nur EINMAL aufgerufen (Cache)
            expect(checkPermissionsCalls.length).to.equal(1);
        });

        it('cached auch ein negatives Ergebnis', async () => {
            checkPermissionsResult = false;
            const definition = new PermissionTestDefinition('Ticket');

            const first = await definition.testCheckReadPermissions('contacts');
            const second = await definition.testCheckReadPermissions('contacts');

            expect(first).to.equal(false);
            expect(second).to.equal(false);
            expect(checkPermissionsCalls.length).to.equal(1);
        });

        it('fragt unterschiedliche Resources separat ab', async () => {
            const definition = new PermissionTestDefinition('Ticket');

            await definition.testCheckReadPermissions('tickets');
            await definition.testCheckReadPermissions('contacts');

            expect(checkPermissionsCalls.length).to.equal(2);
        });
    });

    // ========================================================================
    // Statische Operator-Getter
    // ========================================================================

    describe('statische Operator-Getter', () => {

        it('getStringOperators liefert die String-Operatoren', () => {
            const operators = SearchDefinition.getStringOperators();

            expect(operators).to.deep.equal([
                SearchOperator.CONTAINS,
                SearchOperator.STARTS_WITH,
                SearchOperator.ENDS_WITH,
                SearchOperator.EQUALS,
                SearchOperator.LIKE
            ]);
        });

        it('getDateTimeOperators enthaelt BETWEEN und relative Operatoren', () => {
            const operators = SearchDefinition.getDateTimeOperators();

            expect(operators).to.contain(SearchOperator.BETWEEN);
            expect(operators).to.contain(SearchOperator.WITHIN_THE_LAST);
            expect(operators).to.contain(SearchOperator.IN_LESS_THAN);
            expect(operators).to.have.lengthOf(12);
        });

        it('getRelativeDateTimeOperators ist Teilmenge der DateTime-Operatoren ohne BETWEEN', () => {
            const relative = SearchDefinition.getRelativeDateTimeOperators();
            const all = SearchDefinition.getDateTimeOperators();

            expect(relative).to.not.contain(SearchOperator.BETWEEN);
            for (const op of relative) {
                expect(all).to.contain(op);
            }
            expect(relative).to.have.lengthOf(7);
        });

        it('getNumberOperators liefert die Zahlen-Operatoren', () => {
            const operators = SearchDefinition.getNumberOperators();

            expect(operators).to.deep.equal([
                SearchOperator.EQUALS,
                SearchOperator.LESS_THAN,
                SearchOperator.GREATER_THAN,
                SearchOperator.LESS_THAN_OR_EQUAL,
                SearchOperator.GREATER_THAN_OR_EQUAL,
                SearchOperator.BETWEEN
            ]);
        });
    });

    // ========================================================================
    // getFilterCriteria / getDefaultSearchCriteria
    // ========================================================================

    describe('getFilterCriteria', () => {

        it('nutzt STRING und AND fuer einen Nicht-BETWEEN-Operator', () => {
            const definition = new TestSearchDefinition('Ticket');
            const searchValue = new ObjectPropertyValue(
                'Title', SearchOperator.CONTAINS, 'test'
            );

            const criteria = definition.getFilterCriteria(searchValue);

            expect(criteria.property).to.equal('Title');
            expect(criteria.operator).to.equal(SearchOperator.CONTAINS);
            expect(criteria.type).to.equal(FilterDataType.STRING);
            expect(criteria.filterType).to.equal(FilterType.AND);
            expect(criteria.value).to.equal('test');
        });

        it('nutzt DATETIME fuer den BETWEEN-Operator', () => {
            const definition = new TestSearchDefinition('Ticket');
            const searchValue = new ObjectPropertyValue(
                'Created', SearchOperator.BETWEEN, ['2026-08-01', '2026-08-31']
            );

            const criteria = definition.getFilterCriteria(searchValue);

            expect(criteria.type).to.equal(FilterDataType.DATETIME);
            expect(criteria.value).to.deep.equal(['2026-08-01', '2026-08-31']);
        });
    });

    describe('getDefaultSearchCriteria', () => {

        it('liefert per Default ein leeres Array', () => {
            const definition = new TestSearchDefinition('Ticket');
            expect(definition.getDefaultSearchCriteria()).to.deep.equal([]);
        });
    });
});