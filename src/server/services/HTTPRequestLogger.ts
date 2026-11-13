/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { AxiosError, AxiosResponse } from 'axios';
import { LoggingService } from './LoggingService';
import winston from 'winston';
import { RequestCounter } from './RequestCounter';

export class HTTPRequestLogger {

    private static INSTANCE: HTTPRequestLogger;

    public static getInstance(): HTTPRequestLogger {
        if (!HTTPRequestLogger.INSTANCE) {
            HTTPRequestLogger.INSTANCE = new HTTPRequestLogger();
        }
        return HTTPRequestLogger.INSTANCE;
    }

    private constructor() {
        const logDirectory = LoggingService.createLogDirectory();

        try {
            this.createLogger(logDirectory);
        } catch (error) {
            console.error(error);
            console.error(error.stack);
        }
    }

    private logger: winston.Logger;

    private requests: Map<string, RequestEntry> = new Map();

    public start(method: string, resource: string, parameter: string, clientId: string): string {
        const entry = new RequestEntry(method, resource, parameter, clientId);
        this.requests.set(entry.id, entry);
        return entry.id;
    }

    public stop(id: string, response?: any): void {
        if (id && this.requests?.has(id)) {
            const entry = this.requests.get(id);

            const end = Date.now();
            const duration = end - entry.startTime;

            if (response.isAxiosError) {
                response = response.response;
            }

            const stringLength = JSON.stringify((response as AxiosResponse)?.data)?.length * 2;
            const size = (stringLength / 1024)?.toFixed(3);
            const status = (response as AxiosResponse)?.status || (response as AxiosError)?.response?.status;
            const backendDurationTotal = Math.ceil((response as AxiosResponse)?.headers['x-runtime'] * 1000);
            const backendDurationApp = Math.ceil((response as AxiosResponse)?.headers['kix-request-duration'] * 1000);
            const backendPID = (response as AxiosResponse)?.headers['kix-worker-pid'];
            const backendTimeTillExecution = Math.ceil((response as AxiosResponse)?.headers['kix-request-tte'] * 1000);

            const pid = process.pid;
            this.logger.info(`${pid}\t${backendPID}\t${entry.clientId}\t${entry.startTime}\t${duration}\t${backendTimeTillExecution}\t${backendDurationTotal}\t${backendDurationApp}\t${entry.method}\t${status}\t${size}\t${entry.resource}\t${entry.parameter}`);

            const durationFactor: number = process.env['REQUEST_DURATION_WARNING_FACTOR'] ? Number(process.env['REQUEST_DURATION_WARNING_FACTOR']) : 4;
            if (duration >= backendDurationTotal * durationFactor) {
                LoggingService.getInstance().warning(`PERFORMANCE: possible performance bottleneck!
                    ClientID: ${entry.clientId}
                    PID: ${pid}
                    BE Worker PID: ${backendPID}
                    Duration: ${duration} ms
                    BE TTE: ${backendTimeTillExecution} ms
                    BE Duration Total: ${backendDurationTotal} ms
                    BE Duration App: ${backendDurationApp} ms
                    Method: ${entry.method}
                    Status: ${status}
                    Size: ${size}
                    Resource: ${entry.resource}
                    Parameters: ${entry.parameter}
                    HTTP Request Queue Size: ${RequestCounter.getInstance().getPendingHTTPRequestCount()}
                    Socket Request Queue Size: ${RequestCounter.getInstance().getPendingSocketRequestCount()}`
                );
            }

            this.requests.delete(id);
        }
    }

    private createLogger(logDirectory?: string): void {
        const winstonLevels = {
            ERROR: 'error',
            WARNING: 'warn',
            INFO: 'info',
            DEBUG: 'debug',
        };

        this.logger = winston.createLogger({
            level: winstonLevels.INFO,
            format: winston.format.combine(
                winston.format.timestamp({
                    format: () => {
                        const date = new Date();
                        const year = date.getFullYear();
                        const month = (date.getMonth() + 1).toString().padStart(2, '0');
                        const day = date.getDate().toString().padStart(2, '0');

                        const hours = date.getHours().toString().padStart(2, '0');
                        const minutes = date.getMinutes().toString().padStart(2, '0');
                        const seconds = date.getSeconds().toString().padStart(2, '0');

                        return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
                    }
                }),
                winston.format.printf((info) => {
                    const {
                        timestamp, level, message, ...args
                    } = info;

                    let params = Object.keys(args).length ? JSON.stringify(args, null, 2) : '';
                    params = params.replace((/[\t\n\r]/gm), '');
                    return `${timestamp}\t${level}\t${message}\t${params}`;
                }),
            ),
            transports: [
                new (require('winston-daily-rotate-file'))({
                    level: winstonLevels.INFO,
                    name: 'default-file',
                    filename: logDirectory + '/http-request.log',
                    humanReadableUnhandledException: true,
                    handleExceptions: true,
                    maxSize: '100m',
                    prepend: true,
                    maxFiles: '20'
                })
            ]
        });
    }
}

class RequestEntry {

    public id: string;
    public startTime = Date.now();

    public constructor(
        public method: string,
        public resource: string,
        public parameter: string,
        public clientId: string
    ) {
        this.id = `${Date.now()} - ${method} - ${resource}`;
        this.parameter = this.parameter.replace(/"((?:\\"|[^"]){100})(?:\\"|[^"])*?"/sg, '"$1..."');

        if (resource === 'clientregistrations' && method === 'POST') {
            this.parameter = '';
        }
    }

}