/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { ComponentState } from './ComponentState';
import { ChartConfiguration } from 'chart.js';
import { AbstractMarkoComponent } from '../../core/AbstractMarkoComponent';
import { TranslationService } from '../../../../translation/webapp/core/TranslationService';


declare let Chart: any;

class Component extends AbstractMarkoComponent<ComponentState> {

    public config: ChartConfiguration = null;
    private chart: Chart;
    private updateTimeout: ReturnType<typeof setTimeout>;
    private visibleTimeout: ReturnType<typeof setTimeout>;

    public onCreate(input: any): void {
        super.onCreate(input);
        this.state = new ComponentState();
    }

    public onInput(input: any): void {
        super.onInput(input);
        if (!this.config) {
            this.setConfig(input.config);
        }
        this.state.label = input.title;
        if (this.updateTimeout) {
            clearTimeout(this.updateTimeout);
        }
        this.updateTimeout = setTimeout(() => {
            this.setConfig(input.config);
            if (this.chart) {
                this.chart.update();
            }
            this.updateTimeout = null;
        }, 600);
    }

    private setConfig(config: ChartConfiguration): void {
        if (config) {
            if (!this.config) {
                this.config = {};
            }
            if (!this.config.data) {
                this.config.data = {};
            }
            this.config.data.datasets = config.data ? [...config.data.datasets] : [];
            this.config.data.labels = config.data ? [...config.data.labels] : [];
            this.config.options = config.options;
            this.config.plugins = config.plugins;
            this.config.type = config.type;
        } else {
            this.config = null;
        }
        if (this.config) {
            if (!this.config.options) {
                this.config.options = { animation: { duration: 600 } };
            } else if (!this.config.options.animation) {
                this.config.options.animation = { duration: 600 };
            }
            this.config.options.responsive = true;
            this.config.options.maintainAspectRatio = false;
            if (this.chart) {
                this.chart['options'] = this.config.options;
            }
        }
    }

    public async onMount(): Promise<void> {
        await super.onMount();
        this.context?.registerListener(this.state.chartId, {
            sidebarRightToggled: () => {
                setTimeout(() => {
                    if (window.innerWidth > 1600) {
                        this.createChart();
                    }
                }, 10);
            },
            sidebarLeftToggled: () => {
                setTimeout(() => {
                    if (window.innerWidth > 1300) {
                        this.createChart();
                    }
                }, 10);
            },
            objectChanged: (): void => { return; },
            objectListChanged: () => { return; },
            filteredObjectListChanged: (): void => { return; },
            scrollInformationChanged: () => { return; },
            additionalInformationChanged: (): void => { return; }
        });

        window.addEventListener('resize', this.createChart.bind(this), false);
        window.addEventListener('beforeprint', this.beforePrint.bind(this));

        this.state.label = await TranslationService.translate(this.state.label);

        this.createChart();
    }

    private beforePrint(): void {
        if (this.chart) {
            this.chart.resize();
        }
    }

    private createChart(): void {
        if (this.visibleTimeout) {
            clearTimeout(this.visibleTimeout);
            this.visibleTimeout = null;
        }
        const canvasElement = (this as any).getEl(this.state.chartId);
        if (canvasElement) {
            // only prepare if visible
            if (canvasElement.offsetParent) {
                const ctx = canvasElement.getContext('2d');
                if (ctx) {
                    if (this.chart) {
                        try {
                            this.chart.destroy();
                        } catch (e) {
                            //
                        }
                    }
                    this.chart = new Chart(ctx, this.config);
                    this.createAltDescription();
                }
            }
            else {
                this.visibleTimeout = setTimeout(this.createChart.bind(this), 200);
            }
        }
    }

    private async createAltDescription(): Promise<void> {
        this.state.altDescription = '';
        const altData: string[][] = [];
        if (Array.isArray(this.config.data?.labels)) {
            this.config.data.labels.forEach((value) => {
                altData.push([value.toString()]);
            });
        }
        if (Array.isArray(this.config.data?.datasets)) {
            this.config.data?.datasets?.forEach(async (value) => {
                value.data?.forEach(async (value, index) => {
                    if (!Array.isArray(altData[index])) {
                        altData[index] = [await TranslationService.translate('Translatable#Value')];
                    }
                    altData[index].push(value);
                });
            });
        }
        altData.forEach((value, index) => {
            if (index > 0) {
                this.state.altDescription += ', ';
            }
            const label = value.shift();
            this.state.altDescription += label + ': ' + value.join(' / ');
        });
    }

    public onDestroy(): void {
        if (this.chart) {
            try {
                this.chart.destroy();
                this.chart = null;
            } catch (e) {
                //
            }
        }
        window.removeEventListener('resize', this.createChart.bind(this), false);
        window.removeEventListener('beforeprint', this.beforePrint.bind(this));
    }

}

module.exports = Component;
