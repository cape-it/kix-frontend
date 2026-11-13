/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { IKIXModuleExtension } from '../../model/IKIXModuleExtension';
import { UIComponent } from '../../model/UIComponent';
import { KIXExtension } from '../../../../server/model/KIXExtension';

class Extension extends KIXExtension implements IKIXModuleExtension {

    public id = 'kix-module-modal';

    public applications: string[] = ['agent-portal'];

    public external: boolean = false;

    public webDependencies: string[] = [
        './modal/webapp'
    ];

    public initComponents: UIComponent[] = [
        new UIComponent('UIModule', '/kix-module-modal$0/webapp/core/ModalUIModule', [])
    ];

    public uiComponents: UIComponent[] = [
        new UIComponent('info-modal', '/kix-module-modal$0/webapp/components/info-modal', []),
        new UIComponent('info-modal-tray', '/kix-module-modal$0/webapp/components/info-modal-tray', []),
    ];

}

module.exports = (data, host, options): Extension => {
    return new Extension();
};