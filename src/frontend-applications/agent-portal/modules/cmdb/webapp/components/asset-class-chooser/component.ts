/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { ComponentState } from './ComponentState';
import { IdService } from '../../../../../model/IdService';
import { KIXObjectLoadingOptions } from '../../../../../model/KIXObjectLoadingOptions';
import { KIXObjectService } from '../../../../base-components/webapp/core/KIXObjectService';
import { ConfigItemClass } from '../../../model/ConfigItemClass';
import { KIXObjectType } from '../../../../../model/kix/KIXObjectType';
import { TreeNode } from '../../../../base-components/webapp/core/tree';
import { TranslationService } from '../../../../translation/webapp/core/TranslationService';
import { LabelService } from '../../../../base-components/webapp/core/LabelService';
import { KIXObjectProperty } from '../../../../../model/kix/KIXObjectProperty';
import { FilterCriteria } from '../../../../../model/FilterCriteria';
import { FilterDataType } from '../../../../../model/FilterDataType';
import { SearchOperator } from '../../../../search/model/SearchOperator';
import { FilterType } from '../../../../../model/FilterType';
import { ConfigItemProperty } from '../../../model/ConfigItemProperty';
import { SortUtil } from '../../../../../model/SortUtil';
import { DataType } from '../../../../../model/DataType';
import { EventService } from '../../../../base-components/webapp/core/EventService';
import { ContextEvent } from '../../../../base-components/webapp/core/ContextEvent';
import { AbstractMarkoComponent } from '../../../../base-components/webapp/core/AbstractMarkoComponent';
import { NewConfigItemDialogContext } from '../../core/context/NewConfigItemDialogContext';
import { SessionAPIClient } from '../../../../../api-client/session/Session';

export class Component extends AbstractMarkoComponent<ComponentState, NewConfigItemDialogContext> {

    public listenerId: string;
    public textFilterValue: string;

    public onCreate(input: any): void {
        super.onCreate(input);
        this.state = new ComponentState(input.instanceId);
        this.listenerId = IdService.generateDateBasedId('asset-class-chooser-');
    }

    public async onMount(): Promise<void> {
        await super.onMount();
        this.state.widgetConfiguration = await this.context.getWidgetConfiguration(this.state.instanceId);

        const loadingOptions = new KIXObjectLoadingOptions([
            new FilterCriteria(
                KIXObjectProperty.VALID_ID, SearchOperator.EQUALS, FilterDataType.NUMERIC, FilterType.AND, 1
            )
        ]);

        loadingOptions.cacheType = `${KIXObjectType.CONFIG_ITEM_CLASS}_STATS`;
        const user = await SessionAPIClient.getCurrentUser();
        const requiredPermission = {
            Object: KIXObjectType.USER,
            ObjectID: user?.UserID,
            Permission: 'WRITE'
        };
        loadingOptions.query.push(['requiredPermission', JSON.stringify(requiredPermission)]);

        const ciClasses = await KIXObjectService.loadObjects<ConfigItemClass>(
            KIXObjectType.CONFIG_ITEM_CLASS, null, loadingOptions, null, false
        ).catch((): ConfigItemClass[] => []);
        this.state.nodes = await this.prepareTreeNodes(ciClasses);

        const formInstance = await this.context.getFormManager().getFormInstance();
        const classId = this.context.getAdditionalInformation(ConfigItemProperty.CLASS_ID);
        if (classId) {
            this.state.activeNode = this.state.nodes.find((n) => n.id === classId);
        } else if (!formInstance && this.state.nodes?.length) {
            this.state.activeNode = this.state.nodes[0];
        } else if (this.state.nodes?.length) {
            const classIdValue = await formInstance.getFormFieldValueByProperty(ConfigItemProperty.CLASS_ID);
            if (classIdValue?.value) {
                this.state.activeNode = this.state.nodes.find((n) => n.id === classIdValue.value);
                this.context.setAdditionalInformation(ConfigItemProperty.CLASS_ID, classIdValue.value);
                EventService.getInstance().publish(ContextEvent.DISPLAY_VALUE_UPDATED, this);
            }
        }
    }

    private async prepareTreeNodes(configItemClasses: ConfigItemClass[]): Promise<TreeNode[]> {
        const nodes = [];
        if (configItemClasses) {
            for (const c of configItemClasses) {
                const name = await TranslationService.translate(c.Name, []);
                const icon = LabelService.getInstance().getObjectIcon(c);
                nodes.push(new TreeNode(c.ID, name, icon));
            }
        }

        SortUtil.sortObjects(nodes, 'label', DataType.STRING);

        return nodes;
    }

    public async activeNodeChanged(node: TreeNode): Promise<void> {
        this.state.activeNode = node;
        this.context?.setClassId(node?.id);
    }

    public async filter(textFilterValue?: string): Promise<void> {
        this.state.filterValue = textFilterValue;
    }


    public onDestroy(): void {
        super.onDestroy();
    }

    public onInput(input: any): void {
        super.onInput(input);
    }
}

module.exports = Component;
