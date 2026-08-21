/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { KIXObjectType } from '../../../../../model/kix/KIXObjectType';
import { ContextService } from '../../../../base-components/webapp/core/ContextService';
import { ObjectFormValue } from '../../../../object-forms/model/FormValues/ObjectFormValue';
import { ObjectFormValueMapper } from '../../../../object-forms/model/ObjectFormValueMapper';
import { ObjectCommitHandler } from '../../../../object-forms/webapp/core/ObjectCommitHandler';
import { User } from '../../../../user/model/User';
import { UserProperty } from '../../../../user/model/UserProperty';
import { Contact } from '../../../model/Contact';
import { NewContactDialogContext } from '../context/NewContactDialogContext';
import { KIXObjectService } from '../../../../base-components/webapp/core/KIXObjectService';
import { OutOfOfficeProperty } from '../../../../user/model/OutOfOfficeProperty';
import { ContactObjectFormValueMapper } from './ContactObjectFormValueMapper';

export class ContactObjectCommitHandler extends ObjectCommitHandler<Contact> {

    public constructor(protected objectValueMapper: ObjectFormValueMapper) {
        super(objectValueMapper, KIXObjectType.CONTACT);
    }

    public async commitObject(): Promise<string | number> {
        const id = await super.commitObject();
        const context = ContextService.getInstance().getActiveContext<NewContactDialogContext>();
        if (context) {
            context.contactId = Number(id);
        }
        return id;
    }

    // eslint-disable-next-line max-lines-per-function
    public async prepareObject(
        contact: Contact, objectValueMapper?: ObjectFormValueMapper, forCommit: boolean = true
    ): Promise<Contact> {
        const newContact = await super.prepareObject(contact, objectValueMapper, forCommit);

        // no user assigned and no context => delete user data
        if (
            !newContact.AssignedUserID
            && !newContact.User?.IsAgent
            && !newContact.User?.IsCustomer
        ) {
            delete newContact.User;
        }
        // no user permission => delete user data
        // TODO: check also/instead whether changes have been made to the user object
        else if (!(objectValueMapper as ContactObjectFormValueMapper)?.hasUserCreatePermission) {
            delete newContact.User;
        }
        // user assigned and no context => only update context for user
        else if (
            newContact.AssignedUserID
            && !newContact.User?.IsAgent
            && !newContact.User?.IsCustomer
        ) {
            const users = await KIXObjectService.loadObjects<User>(KIXObjectType.USER, [newContact.AssignedUserID])
                .catch((): User[] => []);
            if (Array.isArray(users) && users.length) {
                newContact.User = users[0];
                newContact.User.IsAgent = 0;
                newContact.User.IsCustomer = 0;
            }
            // unassign user from contact
            else {
                delete newContact.User;
                newContact.AssignedUserID = null;
            }
        }
        else if (Array.isArray(newContact.User?.Preferences)) {
            const userAccessFormValue = objectValueMapper?.findFormValue(UserProperty.USER_ACCESS);
            const preferencesFormValue = userAccessFormValue?.findFormValue(UserProperty.PREFERENCES);
            newContact.User.Preferences = newContact.User.Preferences.filter(
                (pref) => this.checkPerferenceFormValues(pref.ID, preferencesFormValue?.formValues)
            );
        }

        this.checkOutOfOfficeFormValues(newContact, objectValueMapper);
        return newContact;
    }

    private checkPerferenceFormValues(property: any, formValues?: ObjectFormValue[]): boolean {
        if (formValues?.length) {
            return formValues.some(
                (fv) => {
                    let result: boolean = false;
                    if (fv?.getObjectProperty('ID') === property) {
                        result = true;
                    }
                    else if (fv?.formValues?.length) {
                        result = this.checkPerferenceFormValues(property, fv?.formValues);
                    }
                    return result;
                }
            );
        }
        return false;
    }

    private checkOutOfOfficeFormValues(newContact: Contact, objectValueMapper?: ObjectFormValueMapper): void {
        const oooFormValue = objectValueMapper?.findFormValue(UserProperty.OUT_OF_OFFICE);
        const startFormValue = oooFormValue?.findFormValue(OutOfOfficeProperty.START);
        const endFormValue = oooFormValue?.findFormValue(OutOfOfficeProperty.END);
        const substituteFormValue = oooFormValue?.findFormValue(OutOfOfficeProperty.SUBSTITUTE);

        if (startFormValue?.value) {
            newContact.User.OutOfOffice.Start = startFormValue.value;
        }

        if (endFormValue?.value) {
            newContact.User.OutOfOffice.End = endFormValue.value;
        }

        if (Array.isArray(substituteFormValue?.value)) {
            newContact.User.OutOfOffice.Substitute = substituteFormValue.value[0];
        }
    }

}