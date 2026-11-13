/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { AutoCompleteConfiguration } from '../../../../../../model/configuration/AutoCompleteConfiguration';
import { DataType } from '../../../../../../model/DataType';
import { KIXObjectType } from '../../../../../../model/kix/KIXObjectType';
import { KIXObjectLoadingOptions } from '../../../../../../model/KIXObjectLoadingOptions';
import { SortUtil } from '../../../../../../model/SortUtil';
import { KIXObjectService } from '../../../../../base-components/webapp/core/KIXObjectService';
import { LabelService } from '../../../../../base-components/webapp/core/LabelService';
import { TreeNode, TreeUtil } from '../../../../../base-components/webapp/core/tree';
import { Contact } from '../../../../../customer/model/Contact';
import { ObjectFormValue } from '../../../../../object-forms/model/FormValues/ObjectFormValue';
import { SelectObjectFormValue } from '../../../../../object-forms/model/FormValues/SelectObjectFormValue';
import { ObjectFormValueMapper } from '../../../../../object-forms/model/ObjectFormValueMapper';
import { FilterCriteria } from '../../../../../../model/FilterCriteria';
import { SearchOperator } from '../../../../../search/model/SearchOperator';
import { FilterDataType } from '../../../../../../model/FilterDataType';
import { FilterType } from '../../../../../../model/FilterType';
import { SystemAddress } from '../../../../../system-address/model/SystemAddress';
import { FormFieldConfiguration } from '../../../../../../model/configuration/FormFieldConfiguration';
import { FormContext } from '../../../../../../model/configuration/FormContext';
import { ArticleProperty } from '../../../../model/ArticleProperty';
import { KIXObjectProperty } from '../../../../../../model/kix/KIXObjectProperty';
import { Channel } from '../../../../model/Channel';
import { FormValueProperty } from '../../../../../object-forms/model/FormValueProperty';
import { EmailRecipientUtil } from '../../../../../base-components/webapp/core/EmailRecipientUtil';

export class RecipientFormValue extends SelectObjectFormValue<any> {

    objectBindingId: string;

    public constructor(public property: string,
        object: any,
        objectValueMapper: ObjectFormValueMapper,
        public parent: ObjectFormValue,
    ) {
        super(property, object, objectValueMapper, parent);
        this.maxSelectCount = -1;
        this.freeText = true;
        this.objectType = KIXObjectType.CONTACT;
        this.isAutoComplete = true;
        this.multiselect = true;
        this.autoCompleteConfiguration = new AutoCompleteConfiguration(undefined, undefined, undefined, 'Contact');
    }

    public async initFormValue(): Promise<void> {
        await super.initFormValue();
        // no defaultValue: setDefaultValue => preparePlaceholders => getEmailValues not done,
        // so maybe missing " on realnames
        if (this.value && !this.defaultValue) {
            if (Array.isArray(this.value)) {
                const formattedEntries = this.value.map((entry) => {
                    const parts = EmailRecipientUtil.getEmailParts(entry);
                    if (parts?.name) {
                        // make sure name is between "" (max muster <max@muster.com> => "max muster" <max@muster.com>)
                        return `"${parts.name}" <${parts.email}>`;
                    }
                    return parts.email;
                });
                this.value = formattedEntries.filter((e) => e);
            } else {
                this.value = EmailRecipientUtil.parseAddressesAsStrings(this.value);
            }
        }

        if (!this.autoCompleteConfiguration?.noResultsObjectName) {
            const objectName = await LabelService.getInstance().getObjectName(KIXObjectType.CONTACT, true, false);
            this.autoCompleteConfiguration.noResultsObjectName = objectName;
        }

        if (
            !this.autoCompleteConfiguration?.limit
            && this.autoCompleteConfiguration?.limit !== 0
        ) {
            this.autoCompleteConfiguration.limit = 10;
        }

        const channelFV = this.objectValueMapper.findFormValue(ArticleProperty.CHANNEL_ID);
        if (channelFV?.enabled) {
            await this.handleEnable(channelFV.value, true);
        }
    }

    public async postInitFormValue(): Promise<void> {
        this.objectBindingId = this.object?.addBinding(ArticleProperty.CHANNEL_ID, async (value: number) => {
            this.handleEnable(value);
        });
    }

    public destroy(): void {
        if (this.objectBindingId) {
            this.objectValueMapper.object.removeBindings([this.objectBindingId]);
        }
        super.destroy();
    }

    private async handleEnable(channelId: number, byInit?: boolean): Promise<void> {
        let channel;
        if (channelId) {
            const channels = await KIXObjectService.loadObjects<Channel>(KIXObjectType.CHANNEL, [channelId])
                .catch((): Channel[] => []);
            channel = Array.isArray(channels) && channels.length ? channels[0] : null;
        }
        if (channel?.Name === 'email' || this.objectValueMapper.objectFormHandler.configurationMode) {
            const isEdit = this.objectValueMapper.formContext === FormContext.EDIT;

            // use default if given
            if (!this.value && this.defaultValue) {
                await this.setFormValue(this.defaultValue);
            }

            if (this.property === ArticleProperty.TO && isEdit) {
                this.visible = true;
                this.setNewInitialState(FormValueProperty.VISIBLE, true);
                this.setNewInitialState(FormValueProperty.ENABLED, true);
            }

            if (this.property === ArticleProperty.CC) {
                const toValue = this.formValues.find((fv) => fv.property === ArticleProperty.TO);
                const canShow = ((!toValue?.enabled || !toValue.visible) && !isEdit) || this.value ||
                    this.objectValueMapper?.objectFormHandler?.configurationMode ||
                    (byInit && this.visible);
                this.visible = canShow;
            }

            if (this.property === ArticleProperty.BCC) {
                const canShow = this.value ||
                    this.objectValueMapper?.objectFormHandler?.configurationMode ||
                    (byInit && this.visible);
                this.visible = canShow;
            }

            if (!this.objectValueMapper?.objectFormHandler?.configurationMode) {
                if (this.property === ArticleProperty.TO && isEdit && !this.required) {
                    this.required = this.visible;
                }
            }

            await this.enable();

            if (this.fieldId) {
                this.isConfigurable = true;
            }
        } else {
            await this.disable(!byInit);
            this.setNewInitialState(FormValueProperty.VISIBLE, false);
            this.setNewInitialState(FormValueProperty.ENABLED, false);
            this.isConfigurable = false;
        }
    }

    protected async prepareSelectableNodes(objects: Contact[]): Promise<void> {
        const nodes: TreeNode[] = await this.getContactNodes(objects);

        SortUtil.sortObjects(nodes, 'label', DataType.STRING);

        if (Array.isArray(this.value)) {
            for (const v of this.value) {
                const node = TreeUtil.findNode(nodes, v);
                if (node) {
                    node.selected = true;
                }
            }
        }

        this.treeHandler?.setTree(nodes, undefined, false, true);
    }

    protected async doLoadSelectedValues(): Promise<void> {
        let selectedNodes: TreeNode[] = [];
        const valueDefined = typeof this.value !== 'undefined' && this.value !== null && this.value.length;

        if (valueDefined && this.treeHandler) {
            const emailValues: [Contact[], string[], string[]] = await this.getEmailValues(this.value);

            if (emailValues[0]?.length) {
                selectedNodes = await this.getContactNodes(emailValues[0]);
            }

            if (emailValues[1]?.length) {
                selectedNodes = await this.addEmailAddressNodes(emailValues[1], selectedNodes);
            }

            const placeholderNodes = emailValues[2].map((n) => new TreeNode(n, n, 'kix-icon-man-bubble'));
            selectedNodes = [...selectedNodes, ...placeholderNodes];

            selectedNodes = selectedNodes.filter((n, index) => {
                const findIndex = selectedNodes.findIndex(
                    (v) => v.id.toString().toLocaleLowerCase() === n.id.toString().toLocaleLowerCase()
                );
                return findIndex === index;
            });

            this.treeHandler.setSelection(selectedNodes, true, true, undefined, true);
        } else {
            this.treeHandler?.selectNone(true);
        }

        this.selectedNodes = await this.prepareOverlayIcons(selectedNodes);
    }

    protected async searchObjects(): Promise<Contact[]> {
        const contacts = await super.searchObjects();
        return contacts.filter((c) => c.ValidID === 1);
    }

    private async addEmailAddressNodes(emailAddresses: any[], nodes: TreeNode[]): Promise<TreeNode[]> {
        const searchMailAddresses = emailAddresses.map((v) => v.replace(/.+ <(.+)>/, '$1'));
        const loadingOptions = new KIXObjectLoadingOptions(
            [
                new FilterCriteria(
                    'Email', SearchOperator.IN, FilterDataType.STRING,
                    FilterType.AND, searchMailAddresses
                ),
                new FilterCriteria(
                    KIXObjectProperty.VALID_ID, SearchOperator.EQUALS, FilterDataType.NUMERIC,
                    FilterType.AND, 1
                )
            ]
        );
        loadingOptions.limit = 1;
        loadingOptions.searchLimit = 1;

        const mailContacts = await KIXObjectService.loadObjects<Contact>(
            KIXObjectType.CONTACT, null, loadingOptions, null, true
        );

        const mailNodes = await this.getContactNodes(mailContacts);

        const unknownMailAddressNodes = emailAddresses.map((ma) => {
            const id = ma.replace(/.+ <(.+)>/, '$1');
            return new TreeNode(id, ma, 'kix-icon-man-bubble');
        });

        return [
            ...nodes,
            ...mailNodes.filter((mn) => !nodes.some((n) => n.id === mn.id)),
            ...unknownMailAddressNodes.filter(
                (umn) =>
                    !nodes.some((n) => n.id.toString().toLowerCase() === umn.id.toLowerCase())
                    && (
                        !mailContacts
                        || !mailContacts.some((mc) =>
                            mc.Email.toLowerCase() === umn.id.toLowerCase())
                    )
            )
        ];
    }

    private async getContactNodes(contacts: Contact[]): Promise<TreeNode[]> {
        const nodes: TreeNode[] = [];
        if (contacts && !!contacts.length) {
            for (const o of contacts) {
                const label = await LabelService.getInstance().getObjectText(o, null, null, false);
                const icon = LabelService.getInstance().getObjectIcon(o);
                const node = new TreeNode(o.ID, label, icon, null, null, null,
                    null, null, null, null, undefined, undefined, undefined,
                    `"${o.Firstname} ${o.Lastname}" <${o.Email}>`
                );
                nodes.push(node);
            }
        }
        return nodes;
    }

    public async setObjectValue(value: any): Promise<void> {
        let recipientValue = value;

        if (Array.isArray(value)) {
            const mailAddresses: string[] = [];
            for (const v of value) {
                if (typeof v === 'string') {
                    mailAddresses.push(v);
                } else {
                    // try to solve contact id
                    const contacts = await KIXObjectService.loadObjects<Contact>(KIXObjectType.CONTACT, [v]);
                    if (contacts.length) {
                        mailAddresses.push(contacts[0].Email);
                    }
                }
            }
            recipientValue = mailAddresses.join(',');
        }

        await super.setObjectValue(recipientValue);
    }

    public async initFormValueByField(field: FormFieldConfiguration): Promise<void> {
        await super.initFormValueByField(field);
        const isEdit = this.objectValueMapper.formContext === FormContext.EDIT;
        if ((!this.value || isEdit) && !field.empty) {
            if (this.defaultValue) {
                this.setFormValue(this.defaultValue);
            } else if (field.defaultValue?.value) {
                const value = await this.handlePlaceholders(field.defaultValue?.value);
                this.setFormValue(value);
            }
        }

        if (field.empty) {
            this.setFormValue(null);
        }

        // enable TO if "active" in template for new context
        if (!isEdit && this.property === ArticleProperty.TO) {
            this.enabled = true;
        }

        this.freeText = true;
    }

    protected async handlePlaceholders(value: any): Promise<any> {
        value = await super.handlePlaceholders(value);

        if (value) {
            const emailValues: [Contact[], string[], string[]] = await this.getEmailValues(value);

            let emails = [
                ...emailValues[0].map((c) => c.Email),
                ...emailValues[1]
            ];

            // keep original capitalization
            const checkEmails = emails.map((e) => e.toLocaleLowerCase());
            emails = emails.filter((e, index) => checkEmails.indexOf(e.toLocaleLowerCase()) === index);

            const systemAddresses = await KIXObjectService.loadObjects<SystemAddress>(
                KIXObjectType.SYSTEM_ADDRESS
            );

            // remove system addresses (maybe prior From value by placeholder)
            value = emails.filter((email) => !systemAddresses.some(
                (sa) => sa.Name.toLocaleLowerCase() === email.toLocaleLowerCase())
            );
        }

        return value;
    }

    private async getEmailValues(value): Promise<[Contact[], string[], string[]]> {
        const contactValues: any[] = Array.isArray(value)
            ? value.filter((v) => v !== null && typeof v !== 'undefined')
            : value ? [value] : [];

        const emailAddresses: string[] = [];
        const contactIds: number[] = [];
        const placeholders: string[] = [];
        for (let value of contactValues) {

            if (typeof value === 'string') {
                value = value.replace(/^(.*?),$/, '$1');
            }

            // a placeholder
            if (typeof value === 'string' && value.match(/(<|&lt;)KIX_/)) {
                placeholders.push(value);
            }
            // an email address
            else if (typeof value === 'string' && isNaN(Number(value))) {
                emailAddresses.push(...EmailRecipientUtil.parseAddressesAsStrings(value));
            }
            // probably an id
            else if (value !== null && value !== '') {
                contactIds.push(Number(value));
            }
        }

        let contacts: Contact[] = [];
        if (contactIds?.length) {
            contacts = await KIXObjectService.loadObjects<Contact>(KIXObjectType.CONTACT, contactIds);
        }

        return [contacts, emailAddresses, placeholders];
    }

}