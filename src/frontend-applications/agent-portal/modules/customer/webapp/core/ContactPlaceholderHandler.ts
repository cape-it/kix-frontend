/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { Contact } from '../../model/Contact';
import { PlaceholderService } from '../../../../modules/base-components/webapp/core/PlaceholderService';
import { LabelService } from '../../../../modules/base-components/webapp/core/LabelService';
import { ContactProperty } from '../../model/ContactProperty';
import { KIXObjectProperty } from '../../../../model/kix/KIXObjectProperty';
import { DateTimeUtil } from '../../../../modules/base-components/webapp/core/DateTimeUtil';
import { TranslationService } from '../../../../modules/translation/webapp/core/TranslationService';
import { UserProperty } from '../../../user/model/UserProperty';
import { AbstractPlaceholderHandler } from '../../../base-components/webapp/core/AbstractPlaceholderHandler';
import { DynamicFieldValuePlaceholderHandler } from '../../../dynamic-fields/webapp/core/DynamicFieldValuePlaceholderHandler';

export class ContactPlaceholderHandler extends AbstractPlaceholderHandler {

    public handlerId: string = '200-ContactPlaceholderHandler';

    protected objectStrings: string[] = ['CONTACT'];

    public async replace(
        placeholder: string, contact?: Contact, language?: string, forRichtext?: boolean, translate: boolean = true
    ): Promise<string> {
        let result = '';
        if (contact) {
            const attribute: string = PlaceholderService.getInstance().getAttributeString(placeholder);

            if (
                PlaceholderService.getInstance().isDynamicFieldAttribute(attribute) &&
                DynamicFieldValuePlaceholderHandler
            ) {
                const optionsString: string = PlaceholderService.getInstance().getOptionsString(placeholder);
                result = await DynamicFieldValuePlaceholderHandler.getInstance().replaceDFValue(
                    contact, optionsString, language, forRichtext, translate
                );
            }
            else if (attribute && this.isKnownProperty(attribute)) {
                switch (attribute) {
                    case ContactProperty.ID:
                    case KIXObjectProperty.VALID_ID:
                    case ContactProperty.PRIMARY_ORGANISATION_ID:
                    case ContactProperty.ORGANISATION_IDS:
                        result = contact[attribute] ? contact[attribute].toString() : '';
                        break;
                    case UserProperty.USER_LOGIN:
                    case ContactProperty.FIRSTNAME:
                    case ContactProperty.LASTNAME:
                    case ContactProperty.COMMENT:
                    case ContactProperty.TITLE:
                    case ContactProperty.STREET:
                    case ContactProperty.ZIP:
                        result = await LabelService.getInstance().getDisplayText(contact, attribute, undefined, false);
                        break;
                    case 'UserFirstname':
                        result = await LabelService.getInstance().getDisplayText(
                            contact, ContactProperty.FIRSTNAME, undefined, false
                        );
                        break;
                    case 'UserLastname':
                        result = await LabelService.getInstance().getDisplayText(
                            contact, ContactProperty.LASTNAME, undefined, false
                        );
                        break;
                    case 'Login':
                        result = await LabelService.getInstance().getDisplayText(
                            contact, UserProperty.USER_LOGIN, undefined, false
                        );
                        break;
                    case ContactProperty.EMAIL:
                    case ContactProperty.EMAIL1:
                    case ContactProperty.EMAIL2:
                    case ContactProperty.EMAIL3:
                    case ContactProperty.EMAIL4:
                    case ContactProperty.EMAIL5:
                        result = await LabelService.getInstance().getDisplayText(contact, attribute, undefined, false);
                        if (forRichtext) {
                            result = result.replace(/>/g, '&gt;');
                            result = result.replace(/</g, '&lt;');
                        }
                        break;
                    case KIXObjectProperty.CREATE_TIME:
                    case KIXObjectProperty.CHANGE_TIME:
                        if (translate) {
                            result = await DateTimeUtil.getLocalDateTimeString(contact[attribute], language);
                        } else {
                            result = contact[attribute];
                        }
                        break;
                    default:
                        result = await LabelService.getInstance().getDisplayText(contact, attribute, undefined, false);
                        result = typeof result !== 'undefined' && result !== null
                            ? translate ? await TranslationService.translate(result.toString(), undefined, language)
                                : result.toString() : '';
                }
            }
        }
        return result;
    }

    private isKnownProperty(property: string): boolean {
        let knownProperties = Object.keys(ContactProperty).map((p) => ContactProperty[p]);
        knownProperties = [
            ...knownProperties,
            ...Object.keys(KIXObjectProperty).map((p) => KIXObjectProperty[p]),
            ...Object.keys(UserProperty).map((p) => UserProperty[p]),
            'Login', 'UserFirstname', 'UserLastname'
        ];
        return knownProperties.some((p) => p === property);
    }
}
