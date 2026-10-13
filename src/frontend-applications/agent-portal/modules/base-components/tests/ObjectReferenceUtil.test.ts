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
import { AutoCompleteConfiguration } from '../../../model/configuration/AutoCompleteConfiguration';
import { FormFieldOption } from '../../../model/configuration/FormFieldOption';
import { KIXObject } from '../../../model/kix/KIXObject';
import { KIXObjectLoadingOptions } from '../../../model/KIXObjectLoadingOptions';
import { ObjectReferenceUtil } from '../webapp/components/object-reference-input/ObjectReferenceUtil';
import { ContextService } from '../webapp/core/ContextService';
import { KIXObjectService } from '../webapp/core/KIXObjectService';
import { LabelService } from '../webapp/core/LabelService';
import { ObjectReferenceOptions } from '../webapp/core/ObjectReferenceOptions';
import { ServiceRegistry } from '../webapp/core/ServiceRegistry';
import { UIUtil } from '../webapp/core/UIUtil';

chai.use(chaiAsPromised);
const expect = chai.expect;

// ============================================================================
// Test-Doubles
// ============================================================================

/** Erzeugt ein KIXObject-aehnliches Testobjekt */
function fakeKixObject(
    objectId: string | number, validId: number = 1, objectType: string = 'UnitTest'
): KIXObject {
    return {
        ObjectId: objectId,
        ValidID: validId,
        KIXObjectType: objectType
    } as unknown as KIXObject;
}

/** Stub fuer LabelService mit kontrollierbaren Rueckgaben */
interface LabelServiceStub {
    getObjectText: (object: any, a?: any, b?: any, translatable?: boolean) => Promise<string>;
    getTooltip: (object: any, translatable?: boolean) => Promise<string>;
    getObjectIcon: (object: any) => string;
    getOverlayIcon: (...args: any[]) => Promise<string>;
    getModalDescriptor: (...args: any[]) => Promise<any>;
}

function createLabelServiceStub(overrides: Partial<LabelServiceStub> = {}): LabelServiceStub {
    return {
        getObjectText: async (object: any, _a?: any, _b?: any, translatable?: boolean) =>
            translatable === false ? `raw-${object.ObjectId}` : `text-${object.ObjectId}`,
        getTooltip: async () => '',
        getObjectIcon: () => 'icon',
        getOverlayIcon: async () => 'overlay',
        getModalDescriptor: async () => ({ id: 'modal' }),
        ...overrides
    };
}

// ============================================================================
// Suite
// ============================================================================

describe('ObjectReferenceUtil', () => {

    // Original-Referenzen fuer die Wiederherstellung
    let originalLabelGetInstance: typeof LabelService.getInstance;
    let originalContextGetInstance: typeof ContextService.getInstance;
    let originalServiceRegistryGet: typeof ServiceRegistry.getServiceInstance;
    let originalKixLoadObjects: typeof KIXObjectService.loadObjects;
    let originalKixPrepareTree: typeof KIXObjectService.prepareObjectTree;
    let originalUiGetEditObjectId: typeof UIUtil.getEditObjectId;

    before(() => {
        originalLabelGetInstance = LabelService.getInstance;
        originalContextGetInstance = ContextService.getInstance;
        originalServiceRegistryGet = ServiceRegistry.getServiceInstance;
        originalKixLoadObjects = KIXObjectService.loadObjects;
        originalKixPrepareTree = KIXObjectService.prepareObjectTree;
        originalUiGetEditObjectId = UIUtil.getEditObjectId;
    });

    after(() => {
        LabelService.getInstance = originalLabelGetInstance;
        ContextService.getInstance = originalContextGetInstance;
        ServiceRegistry.getServiceInstance = originalServiceRegistryGet;
        KIXObjectService.loadObjects = originalKixLoadObjects;
        KIXObjectService.prepareObjectTree = originalKixPrepareTree;
        UIUtil.getEditObjectId = originalUiGetEditObjectId;
    });

    beforeEach(() => {
        // Default-Stubs: LabelService ohne Backend, kein aktiver Kontext,
        // kein Edit-Object
        LabelService.getInstance = (() => createLabelServiceStub()) as any;
        ContextService.getInstance = (() => ({
            getActiveContext: () => undefined
        })) as any;
        UIUtil.getEditObjectId = (async () => undefined) as any;
    });

    // ========================================================================
    // createTreeNode
    // ========================================================================

    describe('createTreeNode', () => {

        it('liefert fuer ein String-Object einen TreeNode mit id und label = String', async () => {
            const node = await ObjectReferenceUtil.createTreeNode(
                'nur-ein-string' as any, false, false, false
            );

            expect(node).to.not.equal(undefined);
            expect(node.id).to.equal('nur-ein-string');
            expect(node.label).to.equal('nur-ein-string');
        });

        it('liefert fuer ein gueltiges Objekt (ValidID 1) einen selektierbaren Node', async () => {
            const object = fakeKixObject(42, 1);

            const node = await ObjectReferenceUtil.createTreeNode(object, false, false, false);

            expect(node).to.not.equal(undefined);
            expect(node.id).to.equal(42);
            expect(node.label).to.equal('text-42');
            expect(node.selectable).to.equal(true);
            expect(node.showAsInvalid).to.equal(false);
        });

        it('filtert ein invalides Objekt (ValidID 2) bei showInvalid=false heraus', async () => {
            const object = fakeKixObject(7, 2);

            const node = await ObjectReferenceUtil.createTreeNode(object, false, false, false);

            expect(node).to.equal(undefined);
        });

        it('zeigt ein invalides Objekt bei showInvalid=true als invalid, nicht selektierbar', async () => {
            const object = fakeKixObject(7, 2);

            const node = await ObjectReferenceUtil.createTreeNode(object, true, false, false);

            expect(node).to.not.equal(undefined);
            expect(node.showAsInvalid).to.equal(true);
            // invalidClickable=false und ValidID!=1 -> nicht selektierbar
            expect(node.selectable).to.equal(false);
        });

        it('macht ein invalides Objekt bei invalidClickable=true selektierbar', async () => {
            const object = fakeKixObject(7, 2);

            const node = await ObjectReferenceUtil.createTreeNode(object, true, true, false);

            expect(node).to.not.equal(undefined);
            expect(node.selectable).to.equal(true);
            expect(node.showAsInvalid).to.equal(true);
        });

        it('schliesst ein Objekt aus, dessen ObjectId in filterIds enthalten ist', async () => {
            const object = fakeKixObject(99, 1);

            const node = await ObjectReferenceUtil.createTreeNode(
                object, true, false, false, true, [99]
            );

            expect(node).to.equal(undefined);
        });

        it('verwendet bei useTextAsId=true den nicht-uebersetzten Text als id', async () => {
            const object = fakeKixObject(5, 1);

            const node = await ObjectReferenceUtil.createTreeNode(object, false, false, true);

            expect(node).to.not.equal(undefined);
            // getObjectText mit translatable=false liefert "raw-5"
            expect(node.id).to.equal('raw-5');
            expect(node.label).to.equal('text-5');
        });

        it('setzt tooltip auf "text: tooltip", wenn tooltip vom text abweicht', async () => {
            LabelService.getInstance = (() => createLabelServiceStub({
                getTooltip: async () => 'abweichender-tooltip'
            })) as any;
            const object = fakeKixObject(3, 1);

            const node = await ObjectReferenceUtil.createTreeNode(object, false, false, false);

            expect(node).to.not.equal(undefined);
            expect(node.tooltip).to.equal('text-3: abweichender-tooltip');
        });

        it('setzt tooltip auf text, wenn tooltip gleich text oder leer ist', async () => {
            LabelService.getInstance = (() => createLabelServiceStub({
                getTooltip: async () => ''
            })) as any;
            const object = fakeKixObject(3, 1);

            const node = await ObjectReferenceUtil.createTreeNode(object, false, false, false);

            expect(node).to.not.equal(undefined);
            expect(node.tooltip).to.equal('text-3');
        });

        it('behandelt ValidID undefined als gueltig (Node wird erzeugt)', async () => {
            const object = { ObjectId: 11, KIXObjectType: 'UnitTest' } as unknown as KIXObject;

            const node = await ObjectReferenceUtil.createTreeNode(object, false, false, false);

            expect(node).to.not.equal(undefined);
            expect(node.showAsInvalid).to.equal(true); // ValidID !== 1
        });
    });

    // ========================================================================
    // shouldFilterByTree
    // ========================================================================

    describe('shouldFilterByTree', () => {

        it('liefert true, wenn keine Optionen uebergeben werden', async () => {
            const result = await ObjectReferenceUtil.shouldFilterByTree([]);
            expect(result).to.equal(true);
        });

        it('liefert true, wenn kein OBJECT/AUTOCOMPLETE gesetzt ist', async () => {
            const options = [new FormFieldOption(ObjectReferenceOptions.MULTISELECT, true)];
            const result = await ObjectReferenceUtil.shouldFilterByTree(options);
            expect(result).to.equal(true);
        });

        it('liefert false, wenn der Service einen nicht-leeren FullTextFilter liefert', async () => {
            ServiceRegistry.getServiceInstance = (() => ({
                prepareFullTextFilter: async () => [{ property: 'Fulltext' }]
            })) as any;

            const options = [
                new FormFieldOption(ObjectReferenceOptions.OBJECT, 'UnitTest'),
                new FormFieldOption(ObjectReferenceOptions.AUTOCOMPLETE, new AutoCompleteConfiguration())
            ];

            const result = await ObjectReferenceUtil.shouldFilterByTree(options);
            expect(result).to.equal(false);
        });

        it('liefert true, wenn der Service einen leeren FullTextFilter liefert', async () => {
            ServiceRegistry.getServiceInstance = (() => ({
                prepareFullTextFilter: async () => []
            })) as any;

            const options = [
                new FormFieldOption(ObjectReferenceOptions.OBJECT, 'UnitTest'),
                new FormFieldOption(ObjectReferenceOptions.AUTOCOMPLETE, new AutoCompleteConfiguration())
            ];

            const result = await ObjectReferenceUtil.shouldFilterByTree(options);
            expect(result).to.equal(true);
        });

        it('liefert true, wenn kein Service fuer den Objekttyp registriert ist', async () => {
            ServiceRegistry.getServiceInstance = (() => null) as any;

            const options = [
                new FormFieldOption(ObjectReferenceOptions.OBJECT, 'UnitTest'),
                new FormFieldOption(ObjectReferenceOptions.AUTOCOMPLETE, new AutoCompleteConfiguration())
            ];

            const result = await ObjectReferenceUtil.shouldFilterByTree(options);
            expect(result).to.equal(true);
        });

        it('liefert true, wenn OBJECT gesetzt ist aber AUTOCOMPLETE fehlt', async () => {
            const options = [new FormFieldOption(ObjectReferenceOptions.OBJECT, 'UnitTest')];
            const result = await ObjectReferenceUtil.shouldFilterByTree(options);
            expect(result).to.equal(true);
        });
    });

    // ========================================================================
    // prepareLoadingOptions
    // ========================================================================

    describe('prepareLoadingOptions', () => {

        it('gibt die vom aktiven Kontext aufbereiteten Optionen zurueck', async () => {
            const prepared = new KIXObjectLoadingOptions();
            prepared.limit = 99;

            ContextService.getInstance = (() => ({
                getActiveContext: () => ({
                    prepareLoadingOptions: async () => prepared
                })
            })) as any;

            const result = await ObjectReferenceUtil.prepareLoadingOptions(
                new KIXObjectLoadingOptions(), 'suche'
            );

            expect(result).to.equal(prepared);
            expect(result.limit).to.equal(99);
        });

        it('liefert undefined, wenn kein aktiver Kontext existiert', async () => {
            ContextService.getInstance = (() => ({
                getActiveContext: () => undefined
            })) as any;

            const result = await ObjectReferenceUtil.prepareLoadingOptions(
                new KIXObjectLoadingOptions(), 'suche'
            );

            expect(result).to.equal(undefined);
        });
    });

    // ========================================================================
    // searchObjects
    // ========================================================================

    describe('searchObjects', () => {

        it('liefert ein leeres Array, wenn keine OBJECT-Option gesetzt ist', async () => {
            const result = await ObjectReferenceUtil.searchObjects(10, 'suche', []);
            expect(result).to.deep.equal([]);
        });

        it('liefert ein leeres Array, wenn AUTOCOMPLETE nicht aktiv ist', async () => {
            const options = [new FormFieldOption(ObjectReferenceOptions.OBJECT, 'UnitTest')];
            const result = await ObjectReferenceUtil.searchObjects(10, 'suche', options);
            expect(result).to.deep.equal([]);
        });

        it('laedt Objekte und wendet den FullTextFilter des Services an', async () => {
            const loaded = [fakeKixObject(1), fakeKixObject(2)];

            ServiceRegistry.getServiceInstance = (() => ({
                prepareFullTextFilter: async () => [{ property: 'Fulltext', value: 'suche' }]
            })) as any;
            KIXObjectService.loadObjects = (async () => loaded) as any;
            ContextService.getInstance = (() => ({
                getActiveContext: () => ({
                    prepareLoadingOptions: async (opts: KIXObjectLoadingOptions) => opts
                })
            })) as any;

            const options = [
                new FormFieldOption(ObjectReferenceOptions.OBJECT, 'UnitTest'),
                new FormFieldOption(ObjectReferenceOptions.AUTOCOMPLETE, new AutoCompleteConfiguration(5))
            ];

            const result = await ObjectReferenceUtil.searchObjects(5, 'suche', options);
            expect(result).to.have.lengthOf(2);
        });

        it('filtert das Ergebnis nach OBJECT_IDS, wenn Filter und IDs gesetzt sind', async () => {
            const loaded = [fakeKixObject(1), fakeKixObject(2), fakeKixObject(3)];

            ServiceRegistry.getServiceInstance = (() => ({
                prepareFullTextFilter: async () => [{ property: 'Fulltext', value: 'suche' }]
            })) as any;
            KIXObjectService.loadObjects = (async () => loaded) as any;
            ContextService.getInstance = (() => ({
                getActiveContext: () => ({
                    prepareLoadingOptions: async (opts: KIXObjectLoadingOptions) => opts
                })
            })) as any;

            const options = [
                new FormFieldOption(ObjectReferenceOptions.OBJECT, 'UnitTest'),
                new FormFieldOption(ObjectReferenceOptions.AUTOCOMPLETE, new AutoCompleteConfiguration(5)),
                new FormFieldOption(ObjectReferenceOptions.OBJECT_IDS, [1, 3])
            ];

            const result = await ObjectReferenceUtil.searchObjects(5, 'suche', options);
            // nur ObjectId 1 und 3 bleiben
            expect(result.map((o) => o.ObjectId)).to.deep.equal([1, 3]);
        });

        it('nutzt OBJECT_IDS direkt als Lade-IDs, wenn kein Filter geliefert wird', async () => {
            let receivedObjectIds: any = 'nicht-gesetzt';

            ServiceRegistry.getServiceInstance = (() => ({
                prepareFullTextFilter: async () => null
            })) as any;
            KIXObjectService.loadObjects = (async (
                _type: any, objectIds: any
            ) => {
                receivedObjectIds = objectIds;
                return [fakeKixObject(7)];
            }) as any;
            ContextService.getInstance = (() => ({
                getActiveContext: () => ({
                    prepareLoadingOptions: async (opts: KIXObjectLoadingOptions) => opts
                })
            })) as any;

            const options = [
                new FormFieldOption(ObjectReferenceOptions.OBJECT, 'UnitTest'),
                new FormFieldOption(ObjectReferenceOptions.AUTOCOMPLETE, new AutoCompleteConfiguration(5)),
                new FormFieldOption(ObjectReferenceOptions.OBJECT_IDS, [7])
            ];

            const result = await ObjectReferenceUtil.searchObjects(5, '', options);
            expect(receivedObjectIds).to.deep.equal([7]);
            expect(result).to.have.lengthOf(1);
        });
    });

    // ========================================================================
    // createTreeNodes
    // ========================================================================

    describe('createTreeNodes', () => {

        it('nutzt prepareObjectTree, wenn USE_OBJECT_SERVICE gesetzt ist', async () => {
            let treeCalled = false;
            KIXObjectService.prepareObjectTree = (async () => {
                treeCalled = true;
                return [{ id: 1, label: 'a' }, { id: 2, label: 'b' }] as any;
            }) as any;

            const options = [
                new FormFieldOption(ObjectReferenceOptions.OBJECT, 'UnitTest'),
                new FormFieldOption(ObjectReferenceOptions.USE_OBJECT_SERVICE, true)
            ];

            const nodes = await ObjectReferenceUtil.createTreeNodes(
                [fakeKixObject(1), fakeKixObject(2)], false, false, false, options
            );

            expect(treeCalled).to.equal(true);
            expect(nodes).to.have.lengthOf(2);
        });

        it('erzeugt Nodes je Objekt und sortiert nach label, wenn keine Sortierung vorgegeben', async () => {
            const objects = [fakeKixObject(2), fakeKixObject(1), fakeKixObject(3)];

            const nodes = await ObjectReferenceUtil.createTreeNodes(objects, false, false, false, []);

            expect(nodes).to.have.lengthOf(3);
            // sortiert nach label: text-1, text-2, text-3
            expect(nodes.map((n) => n.label)).to.deep.equal(['text-1', 'text-2', 'text-3']);
        });

        it('sortiert nicht, wenn loadingOptions.sortOrder gesetzt ist', async () => {
            const loadingOptions = new KIXObjectLoadingOptions();
            loadingOptions.sortOrder = 'Name';

            const objects = [fakeKixObject(2), fakeKixObject(1)];
            const options = [
                new FormFieldOption(ObjectReferenceOptions.LOADINGOPTIONS, loadingOptions)
            ];

            const nodes = await ObjectReferenceUtil.createTreeNodes(objects, false, false, false, options);

            // Urspruengliche Reihenfolge bleibt: text-2 vor text-1
            expect(nodes.map((n) => n.label)).to.deep.equal(['text-2', 'text-1']);
        });

        it('ueberspringt Objekte, fuer die createTreeNode undefined liefert', async () => {
            // ein gueltiges und ein invalides Objekt (showInvalid=false)
            const objects = [fakeKixObject(1, 1), fakeKixObject(2, 2)];

            const nodes = await ObjectReferenceUtil.createTreeNodes(objects, false, false, false, []);

            // nur das gueltige Objekt ergibt einen Node
            expect(nodes).to.have.lengthOf(1);
            expect(nodes[0].label).to.equal('text-1');
        });
    });
});