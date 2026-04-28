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