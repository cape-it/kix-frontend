/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import md5 from 'md5';
import { KIXObjectService } from '../../../../../modules/base-components/webapp/core/KIXObjectService';
import { Queue } from '../../../model/Queue';
import { KIXObjectType } from '../../../../../model/kix/KIXObjectType';
import { KIXObject } from '../../../../../model/kix/KIXObject';
import { KIXObjectLoadingOptions } from '../../../../../model/KIXObjectLoadingOptions';
import { KIXObjectSpecificLoadingOptions } from '../../../../../model/KIXObjectSpecificLoadingOptions';
import { QueueProperty } from '../../../model/QueueProperty';
import { TreeNode, TreeNodeProperty, TreeUtil } from '../../../../base-components/webapp/core/tree';
import { TranslationService } from '../../../../../modules/translation/webapp/core/TranslationService';
import { FollowUpType } from '../../../model/FollowUpType';
import { LabelService } from '../../../../base-components/webapp/core/LabelService';
import { UIFilterCriterion } from '../../../../../model/UIFilterCriterion';
import { SessionAPIClient } from '../../../../../api-client/session/Session';
import { TicketStats } from '../../../model/TicketStats';
import { EventService } from '../../../../base-components/webapp/core/EventService';
import { TreeEvent } from '../../../../base-components/webapp/core/tree/TreeEvent';

export class QueueService extends KIXObjectService<Queue> {

    private static INSTANCE: QueueService = null;

    public static getInstance(): QueueService {
        if (!QueueService.INSTANCE) {
            QueueService.INSTANCE = new QueueService();
        }

        return QueueService.INSTANCE;
    }

    private constructor() {
        super(KIXObjectType.QUEUE);
        this.objectConstructors.set(KIXObjectType.QUEUE, [Queue]);
        this.objectConstructors.set(KIXObjectType.FOLLOW_UP_TYPE, [FollowUpType]);
    }

    public isServiceFor(kixObjectType: KIXObjectType): boolean {
        return kixObjectType === KIXObjectType.QUEUE
            || kixObjectType === KIXObjectType.QUEUE_TICKET_STATS
            || kixObjectType === KIXObjectType.FOLLOW_UP_TYPE;
    }

    public getLinkObjectName(): string {
        return 'Queue';
    }

    public async loadObjects<O extends KIXObject>(
        objectType: KIXObjectType, objectIds: Array<string | number>,
        loadingOptions?: KIXObjectLoadingOptions, objectLoadingOptions?: KIXObjectSpecificLoadingOptions,
        cache?: boolean
    ): Promise<O[]> {
        let objects: O[];
        let superLoad = false;
        if (objectType === KIXObjectType.FOLLOW_UP_TYPE) {
            objects = await super.loadObjects<O>(KIXObjectType.FOLLOW_UP_TYPE, null, loadingOptions);
        } else {
            if (!loadingOptions) {
                objects = await super.loadObjects<O>(objectType, null, undefined, undefined, cache);
            } else {
                superLoad = true;
                objects = await super.loadObjects<O>(
                    objectType, objectIds, loadingOptions, objectLoadingOptions, cache
                );
            }
        }

        if (objectIds && !superLoad) {
            objects = objects.filter((c) => objectIds.map((id) => Number(id)).some((oid) => c.ObjectId === oid));
        }

        return objects;
    }

    public async prepareObjectTree(
        queues: Queue[], showInvalid?: boolean, invalidClickable: boolean = false,
        filterIds?: number[], translatable?: boolean, useTextAsId?: boolean
    ): Promise<TreeNode[]> {
        const nodes = [];
        if (queues && !!queues.length) {

            queues = await this.getQueuesHierarchy(queues);

            if (!invalidClickable || !showInvalid) {
                queues = queues.filter(this.filterQueue.bind(this));
            }

            if (filterIds && filterIds.length) {
                queues = queues.filter((q) => !filterIds.some((fid) => fid === q.QueueID));
            }

            for (const queue of queues) {
                const subTree = await this.prepareQueueNode(
                    queue, showInvalid, invalidClickable, filterIds, translatable, useTextAsId
                );
                nodes.push(subTree);
            }
        }

        TreeUtil.sortTree(nodes);

        return nodes;
    }

    private filterQueue(queue: Queue): boolean {
        const result = queue.ValidID === 1 || this.hasValidDescendants(queue.SubQueues);

        if (queue.SubQueues?.length) {
            queue.SubQueues = queue.SubQueues.filter(this.filterQueue.bind(this));
        }

        return result;
    }

    private async prepareQueueNode(
        queue: Queue, showInvalid?: boolean, invalidClickable: boolean = false,
        filterIds?: number[], translatable?: boolean, useTextAsId?: boolean
    ): Promise<TreeNode> {
        const icon = LabelService.getInstance().getObjectIcon(queue);
        const label = await LabelService.getInstance().getObjectText(queue, false, useTextAsId);

        // Generates an MD5 ID from the full name of the pseudo-queue.
        // The pseudo-queue is used only for the visual representation of the queue structure,
        // without making unnecessary queries to identify the queue.
        const queueId = queue.QueueID === -1 ? `pseudo-${md5(queue.Fullname)}` : queue.QueueID;
        const treeNode = new TreeNode(queueId, label, icon);
        treeNode.selectable = invalidClickable ? true : queue.ValidID === 1;
        treeNode.showAsInvalid = queue.ValidID !== 1;

        treeNode.children = [];
        if (queue.SubQueues?.length) {
            for (const subQueue of queue.SubQueues) {
                const subNode = await this.prepareQueueNode(
                    subQueue, showInvalid, invalidClickable, filterIds, translatable, useTextAsId
                );
                treeNode.children.push(subNode);
            }
        }


        return treeNode;
    }

    private hasValidDescendants(queues: Queue[]): boolean {
        let hasValidDescendants: boolean = false;
        if (queues && !!queues.length) {
            for (const queue of queues) {
                if (queue.ValidID === 1) {
                    hasValidDescendants = true;
                } else {
                    hasValidDescendants = this.hasValidDescendants(queue.SubQueues);
                }
                if (hasValidDescendants) {
                    break;
                }
            }
        }
        return hasValidDescendants;
    }

    public async loadQueues(permissions: string[]): Promise<Queue[]> {
        const loadingOptions = new KIXObjectLoadingOptions();
        loadingOptions.query = [];

        if (permissions?.length) {
            const user = await SessionAPIClient.getCurrentUser();
            const requiredPermission = {
                Object: KIXObjectType.USER,
                ObjectID: user?.UserID,
                Permission: permissions.join(',')
            };
            loadingOptions.query.push(['requiredPermission', JSON.stringify(requiredPermission)]);
        }
        const queues = await KIXObjectService.loadObjects<Queue>(KIXObjectType.QUEUE, null, loadingOptions)
            .catch((): Queue[] => []);
        return queues;
    }

    public async getQueuesHierarchy(
        queues?: Queue[], permissions: string[] = [], filterIds?: Array<number>
    ): Promise<Queue[]> {
        let queueTree: Queue[] = [];
        if (!queues) {
            const loadingOptions = new KIXObjectLoadingOptions();
            loadingOptions.query = [];

            if (permissions?.length) {
                const user = await SessionAPIClient.getCurrentUser();
                const requiredPermission = {
                    Object: KIXObjectType.USER,
                    ObjectID: user?.UserID,
                    Permission: permissions.join(',')
                };
                loadingOptions.query.push(['requiredPermission', JSON.stringify(requiredPermission)]);
            }

            loadingOptions.cacheType = 'QUEUE_HIERARCHY';

            queues = await KIXObjectService.loadObjects<Queue>(KIXObjectType.QUEUE, null, loadingOptions)
                .catch((): Queue[] => []);
        }

        if (filterIds && filterIds.length) {
            queues = queues.filter((q) => !filterIds.some((fid) => fid === q.QueueID));
        }

        if (queues?.length) {
            queues = queues.map((q) => new Queue(q));

            for (const queue of queues) {
                if (queue.ParentID) {
                    const parent = queues.find((q) => q.QueueID === queue.ParentID);
                    if (parent) {
                        if (!Array.isArray(parent.SubQueues)) {
                            parent.SubQueues = [];
                        }

                        parent.SubQueues.push(queue);
                    } else {
                        // mark this queue, so that we can build the pseudo structure later
                        queue.ParentID = -1;
                    }
                }
            }

            const pseudoQueues = queues.filter((q) => q.ParentID === -1);
            for (const queue of pseudoQueues) {
                this.buildPseudoQueueStructure(queue, queues);
            }

            queueTree = queues.filter((q) => !q.ParentID);
        }

        return queueTree;
    }

    public static async prepareTicketStats(ticketStats: TicketStats, node: TreeNode, treeId: string): Promise<void> {
        const properties: TreeNodeProperty[] = [];
        const totalCount = ticketStats?.TotalCount || 0;
        const totalTooltip = await TranslationService.translate('Translatable#All tickets', [totalCount]);

        const freeCount = totalCount - (ticketStats?.LockCount || 0);
        const freeTooltip = await TranslationService.translate(
            'Translatable#All free tickets', [totalCount - freeCount]
        );

        properties.push(new TreeNodeProperty(freeCount, freeTooltip));
        properties.push(new TreeNodeProperty(totalCount, totalTooltip));
        node.properties = properties;
        EventService.getInstance().publish(TreeEvent.NODE_UPDATED, { treeId, node });
    }

    public static async loadTicketStats(queueIds: number[]): Promise<TicketStats[]> {
        const loadingOptions = new KIXObjectLoadingOptions();
        loadingOptions.includes = ['TicketStats'];
        loadingOptions.query.push(['TicketStats.StateType', 'Open']);
        loadingOptions.query.push(['TicketStats.NoEscalatedCount', '1']);

        let ticketStats: TicketStats[] = [];
        queueIds = queueIds?.filter((qid) => Number(qid) > 0);
        if (Array.isArray(queueIds) && queueIds?.length) {
            ticketStats = await KIXObjectService.loadObjects<TicketStats>(
                KIXObjectType.QUEUE_TICKET_STATS, queueIds, loadingOptions
            ).catch((): TicketStats[] => []);
        }

        return ticketStats;
    }

    private buildPseudoQueueStructure(queue: Queue, queues: Queue[]): void {
        // get fullname parts
        const names = queue.Fullname.split('::');

        // check for more than root level
        if (names.length > 1) {
            // remove leaf
            names.pop();

            // get fullname of topmost parent
            const parentFullname = names.join('::');

            // check for existing parent
            let parent = queues.find((q) => q.Fullname === parentFullname);

            // no parent exists
            if (!parent) {
                // generate parent queue entry
                parent = new Queue();
                parent.QueueID = -1;
                parent.Name = names[names.length - 1];
                parent.Fullname = parentFullname;
                parent.ValidID = 2;
                parent.SubQueues = [queue];

                // add queue to queuelist
                queues.push(parent);

                // check if parent queue is not on root level
                if (names.length > 1) {
                    // prepare next level
                    this.buildPseudoQueueStructure(parent, queues);
                }
            }
            // existing parent found
            else {
                // init Subqueues array if needed
                if (!Array.isArray(parent.SubQueues)) {
                    parent.SubQueues = [];
                }

                // add queue as sub queue of parent
                parent.SubQueues.push(queue);
            }

            // set parent of queue
            queue.ParentID = parent.QueueID;
        }
    }

    public async getTreeNodes(
        property: string, showInvalid?: boolean, invalidClickable?: boolean,
        filterIds?: Array<string | number>, loadingOptions?: KIXObjectLoadingOptions
    ): Promise<TreeNode[]> {
        const values: TreeNode[] = [];

        switch (property) {
            case QueueProperty.FOLLOW_UP_ID:
                let followUpTypes = await KIXObjectService.loadObjects<FollowUpType>(KIXObjectType.FOLLOW_UP_TYPE);
                if (!showInvalid) {
                    followUpTypes = followUpTypes.filter((q) => q.ValidID === 1);
                }
                for (const type of followUpTypes) {
                    values.push(new TreeNode(type.ID, await TranslationService.translate(type.Name)));
                }
                break;
            default:
        }

        return values;
    }

    public async checkFilterValue(queue: Queue, criteria: UIFilterCriterion): Promise<boolean> {
        let match = false;
        if (criteria.property === QueueProperty.QUEUE_ID) {
            match = (criteria.value as []).some((id: number) => id === queue.QueueID);
        } else {
            match = await super.checkFilterValue(queue, criteria);
        }
        return match;
    }
}
