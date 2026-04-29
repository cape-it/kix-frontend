/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */


import { KIXObjectType } from '../../../../../model/kix/KIXObjectType';
import { AbstractMarkoComponent } from '../../../../base-components/webapp/core/AbstractMarkoComponent';
import { KIXObjectService } from '../../../../base-components/webapp/core/KIXObjectService';
import { ConsoleCommandProperty } from '../../../../system-console/model/ConsoleCommandProperty';
import { ConsoleExecuteResult } from '../../../../system-console/model/ConsoleExecuteResult';
import { TranslationService } from '../../../../translation/webapp/core/TranslationService';
import { ComponentState } from './ComponentState';
import { BrowserUtil } from '../../../../base-components/webapp/core/BrowserUtil';

class Component extends AbstractMarkoComponent<ComponentState> {

    private days: number;
    private jobId: number | string;

    public onCreate(input: any): void {
        super.onCreate(input);
        this.state = new ComponentState();
        this.state.canEmpty = input?.canEmpty || this.state.canEmpty;
        this.state.hint = input?.hint || this.state.hint;
        this.state.label = input?.label || this.state.label;
        this.state.max = input?.max || this.state.max;
        this.state.min = input?.min || this.state.min;
        this.state.placeholder = input?.placeholder || this.state.placeholder;
    }

    public async onMount(): Promise<void> {
        await super.onMount();

        this.jobId = this.context?.getObjectId();
        this.state.translations = await TranslationService.createTranslationObject([
            'Translatable#Close', 'Translatable#Submit', this.state.placeholder, this.state.label,
            this.state.hint, this.state.title
        ]);
    }

    public async keyPressed(event: any): Promise<void> {
        if (event.key === 'Enter') {
            this.closeOverlay(true);
        }
    }

    public inputClicked(event: any): void {
        event.stopPropagation();
        event.preventDefault();
    }

    public async valueChanged(event: any): Promise<void> {
        if (event) {
            this.days = event.target && event.target.value !== '' ? event.target.value : null;
            if (
                isNaN(this.days)
                || (
                    Number(this.days) !== 0
                    && this.days.toString().match(/[\.,]/)
                )
            ) {
                this.state.error = await TranslationService.translate(
                    'Translatable#The number of days given is not a whole number.'
                );
            }
            else {
                this.state.error = '';
            }
        }
    }

    public async closeOverlay(submit: boolean = false): Promise<void> {
        if (submit) {
            const parameters = this.parseParameters();
            let infoMsg = await TranslationService.translate(
                'Translatable#All runs for this job will be deleted. Depending on the number of runs, this may take a while.'
            );
            let successMsg = await TranslationService.translate(
                'Translatable#All runs of the job have been deleted.'
            );
            if (
                !isNaN(this.days)
                && Number(this.days) !== 0
            ) {
                infoMsg = await TranslationService.translate(
                    'Translatable#All runs of the job that are older than {0} days will be deleted. Depending on the number of runs, this may take a while.',
                    [this.days]
                );
                successMsg = await TranslationService.translate(
                    'Translatable#All runs of the job that are older than {0} days have been deleted.',
                    [this.days]
                );
            }
            BrowserUtil.openInfoOverlay(infoMsg);

            await KIXObjectService.createObject(KIXObjectType.CONSOLE_COMMAND, [
                [ConsoleCommandProperty.COMMAND, 'Admin::Automation::JobRun::Delete'],
                [ConsoleCommandProperty.PARAMETERS, parameters]
            ]).then((result: ConsoleExecuteResult) => {
                if (!Boolean(result.ExitCode)) {
                    BrowserUtil.openSuccessOverlay(successMsg);
                }
                else {
                    BrowserUtil.openErrorOverlay('The job runs could not be deleted. Please check the logs.');
                }
            }).catch(() => BrowserUtil.openErrorOverlay('The job runs could not be deleted. Please check the logs.'));
            (this as any).emit('closeOverlay');
        } else {
            (this as any).emit('closeOverlay');
        }
    }

    private parseParameters(): string[] {
        const parameters: string[] = [];
        if (
            !isNaN(this.days)
            && Number(this.days) !== 0
        ) {
            parameters.push('--older-than-days', this.days.toString());
        }
        else {
            parameters.push('--all-runs');
        }
        parameters.push('--job-id', this.jobId.toString());
        parameters.push('--allow-root');

        return parameters;
    }

    public onDestroy(): void {
        super.onDestroy();
    }

    public onInput(input: any): void {
        super.onInput(input);
    }
}

module.exports = Component;
