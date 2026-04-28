import { AbstractMarkoComponent } from '../../../../base-components/webapp/core/AbstractMarkoComponent';
import { ComponentState } from './ComponentState';
import { ContextService } from '../../../../base-components/webapp/core/ContextService';
import { ModalDescriptor } from '../../../model/ModalDescriptor';
import { KIXModulesService } from '../../../../base-components/webapp/core/KIXModulesService';

declare const bootstrap: any;

export class Component extends AbstractMarkoComponent<ComponentState> {

    private modalDescriptor: ModalDescriptor;

    public onCreate(): void {
        this.state = new ComponentState();
    }

    public onInput(input: any): void {
        this.modalDescriptor = input.modalDescriptor;
    }

    public async onMount(): Promise<void> {
        this.context = ContextService.getInstance().getActiveContext();
    }

    public onDestroy(): void {
        // EventService.getInstance().unsubscribe('SOME_EVENT', this.subscriber);
    }

    public openModal(event: any): void {
        event.stopPropagation();
        event.preventDefault();

        const existingModal = bootstrap.Modal.getInstance('#info-modal');
        if (existingModal) {
            existingModal?.dispose();
            const modalElement = document.getElementById('info-modal');
            modalElement?.remove();
        }

        const modalArea = document.getElementById('kix-modal-area');
        if (modalArea) {
            const template = KIXModulesService.getComponentTemplate('info-modal');
            const content = template?.default?.renderSync({ modalDescriptor: this.modalDescriptor });
            content.appendTo(modalArea);

            const templateModal = new bootstrap.Modal('#info-modal', {});
            templateModal?.show();

            const modalElement = document.getElementById('info-modal');
            modalElement.addEventListener('hidden.bs.modal', (event) => {
                modalElement?.remove();
            });
        }
    }

}

module.exports = Component;