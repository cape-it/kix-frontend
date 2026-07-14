/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { ComponentState } from './ComponentState';
import { AbstractMarkoComponent } from '../../../../base-components/webapp/core/AbstractMarkoComponent';
import { JobRun } from '../../../model/JobRun';
import { TranslationService } from '../../../../translation/webapp/core/TranslationService';
import { KIXObjectType } from '../../../../../model/kix/KIXObjectType';
import { JobRunLogProperty } from '../../../model/JobRunLogProperty';
import { SortOrder } from '../../../../../model/SortOrder';
import { Job } from '../../../model/Job';
import { DateTimeUtil } from '../../../../base-components/webapp/core/DateTimeUtil';
import { Cell } from '../../../../table/model/Cell';
import { TableFactoryService } from '../../../../table/webapp/core/factory/TableFactoryService';
import { TableExportUtil } from '../../../../table/webapp/core/TableExportUtil';
import { KIXObjectService } from '../../../../base-components/webapp/core/KIXObjectService';
import { JobRunLog } from '../../../model/JobRunLog';
import { RunLogLoadingOptions } from '../../../model/RunLogLoadingOptions';

class Component extends AbstractMarkoComponent<ComponentState> {

    private jobRun: JobRun;

    public onCreate(input: any): void {
        super.onCreate(input);
        this.state = new ComponentState();
    }

    public onInput(input: any): void {
        super.onInput(input);
        if (input.cell) {
            const cell: Cell = input.cell;
            const jobRun: JobRun = cell.getRow().getRowObject().getObject();
            this.update(jobRun);
        }
    }

    public async onMount(): Promise<void> {
        await super.onMount();
        this.state.title = await TranslationService.translate('Translatable#Download log');
    }

    private async update(jobRun: JobRun): Promise<void> {
        this.jobRun = null;
        if (jobRun && jobRun instanceof JobRun) {
            this.jobRun = jobRun;
            this.state.show = true;
        }
    }

    public async downloadLog(event: any): Promise<void> {
        if (event.key && event.key !== 'Enter') {
            return;
        }

        event.stopPropagation();
        event.preventDefault();

        if (this.jobRun) {
            const runLogs = await KIXObjectService.loadObjects<JobRunLog>(
                KIXObjectType.JOB_RUN_LOG, null, null, new RunLogLoadingOptions(this.jobRun.JobID, this.jobRun.ID)
            ).catch((): JobRunLog[] => []);

            const table = await TableFactoryService.getInstance().createTable(
                'job-run-logs-' + this.jobRun.ID, KIXObjectType.JOB_RUN_LOG, null, null, null, false, false, undefined,
                undefined, undefined, runLogs
            );
            table.sort(JobRunLogProperty.NUMBER, SortOrder.UP);
            await table.initialize();

            let fileName;
            const job = await this.context?.getObject<Job>();
            if (job) {
                fileName = `${job.Name}_Run_${this.jobRun.ID}`;
            }

            if (!fileName) {
                fileName = `Job_${this.jobRun.JobID}_Run_${this.jobRun.ID}`;
            }

            const dateString = DateTimeUtil.getTimestampNumbersOnly(new Date(this.jobRun.StartTime));
            fileName += `_${dateString}`;

            TableExportUtil.export(table, undefined, false, false, false, true, fileName, false);
        }
    }


    public onDestroy(): void {
        super.onDestroy();
    }
}

module.exports = Component;
