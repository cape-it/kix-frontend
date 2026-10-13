/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { RequestObject } from '../../../../../../server/model/rest/RequestObject';
import { KIXObjectProperty } from '../../../../model/kix/KIXObjectProperty';
import { ConfigItemClassProperty } from '../../model/ConfigItemClassProperty';

export class CreateConfigItemClass extends RequestObject {

    public constructor(parameter: Array<[string, any]>) {
        super();

        const index = parameter.findIndex((p) => p[0] === ConfigItemClassProperty.ASSIGNED_PERMISSIONS);
        if (index !== -1) {
            const permissions = parameter[index][1];
            parameter.splice(index, 1);
            parameter.push([KIXObjectProperty.PERMISSIONS, permissions]);
        }

        parameter.forEach((p) => {
            if (p[0] === ConfigItemClassProperty.DEFINITION_STRING) {
                let definitionString = p[1].toString();
                definitionString = definitionString
                    .replace(/\n/g, '\n')
                    .replace(/\u200B/g, '');
                p[1] = definitionString;
            }
            this.applyProperty(p[0], p[1]);
        });
    }

}
