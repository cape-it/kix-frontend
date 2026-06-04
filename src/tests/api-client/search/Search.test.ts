/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import * as chai from 'chai';
import chaiAsPromised from 'chai-as-promised';

import { RequestMethod } from '../../../server/model/rest/RequestMethod';
import { SearchAPIClient } from '../../../frontend-applications/agent-portal/api-client/search/Search';
import { SearchTestData } from './SearchTestData';
import { SearchCache } from '../../../frontend-applications/agent-portal/modules/search/model/SearchCache';
import { KIXObjectType } from '../../../frontend-applications/agent-portal/model/kix/KIXObjectType';

chai.use(chaiAsPromised);
const expect = chai.expect;

describe('API Client Tests - Search', () => {

    describe('loadSearches (no searches available)', () => {

        let originalExecRequest;

        before(() => {
            originalExecRequest = SearchAPIClient.executeRequest;
            SearchAPIClient.executeRequest = async (method: string, resource: string): Promise<Response> => {
                expect(method).equals(RequestMethod.GET);
                expect(resource).equals('/search');
                return new Response(JSON.stringify({ search: [] }));
            };
        });

        after(() => {
            SearchAPIClient.executeRequest = originalExecRequest;
        });

        it('Should execute a GET request to resource /search', async () => {
            const searches = await SearchAPIClient.loadSearches();
            expect(searches).not.undefined;
            expect(searches.length).equals(0);
        });

    });

    describe('loadSearches (with searches)', () => {

        let originalExecRequest;
        let originalFilterSearchesByUserPermission;

        before(() => {
            originalExecRequest = SearchAPIClient.executeRequest;
            SearchAPIClient.executeRequest = async (method: string, resource: string): Promise<Response> => {
                expect(method).equals(RequestMethod.GET);
                expect(resource).equals('/search');
                return new Response(JSON.stringify({ search: [SearchTestData.SUBSTITUTE_SEARCH] }));
            };

            originalFilterSearchesByUserPermission = (SearchAPIClient as any).filterSearchesByUserPermission;
            (SearchAPIClient as any).filterSearchesByUserPermission = (searchArr: SearchCache[]): SearchCache[] => {
                return searchArr;
            }
        });

        after(() => {
            SearchAPIClient.executeRequest = originalExecRequest;
            (SearchAPIClient as any).filterSearchesByUserPermission = originalFilterSearchesByUserPermission;
        });

        it('Should execute a GET request to resource /search', async () => {
            const searches = await SearchAPIClient.loadSearches();
            expect(searches).not.undefined;
            expect(searches.length).equals(1);
        });

    });

    describe('loadSharedSearches (no searches available)', () => {

        let originalExecRequest;

        before(() => {
            originalExecRequest = SearchAPIClient.executeRequest;
            SearchAPIClient.executeRequest = async (method: string, resource: string): Promise<Response> => {
                expect(method).equals(RequestMethod.GET);
                expect(resource).equals('/search/shared');
                return new Response(JSON.stringify({ search: [] }));
            };
        });

        after(() => {
            SearchAPIClient.executeRequest = originalExecRequest;
        });

        it('Should execute a GET request to resource /search/shared', async () => {
            const searches = await SearchAPIClient.loadSharedSearches();
            expect(searches).not.undefined;
            expect(searches.length).equals(0);
        });

    });

    describe('loadSearches (with searches)', () => {

        let originalExecRequest;
        let originalFilterSearchesByUserPermission;

        before(() => {
            originalExecRequest = SearchAPIClient.executeRequest;
            SearchAPIClient.executeRequest = async (method: string, resource: string): Promise<Response> => {
                expect(method).equals(RequestMethod.GET);
                expect(resource).equals('/search/shared');
                return new Response(JSON.stringify({ search: [SearchTestData.SUBSTITUTE_SEARCH] }));
            };

            originalFilterSearchesByUserPermission = (SearchAPIClient as any).filterSearchesByUserPermission;
            (SearchAPIClient as any).filterSearchesByUserPermission = (searchArr: SearchCache[]): SearchCache[] => {
                return searchArr;
            }
        });

        after(() => {
            SearchAPIClient.executeRequest = originalExecRequest;
            (SearchAPIClient as any).filterSearchesByUserPermission = originalFilterSearchesByUserPermission;
        });

        it('Should execute a GET request to resource /search/shared', async () => {
            const searches = await SearchAPIClient.loadSharedSearches();
            expect(searches).not.undefined;
            expect(searches.length).equals(1);
        });

    });

    describe('loadAllSearches (with searches)', () => {

        let originalExecRequest;
        let originalFilterSearchesByUserPermission;

        before(() => {
            originalExecRequest = SearchAPIClient.executeRequest;
            SearchAPIClient.executeRequest = async (method: string, resource: string): Promise<Response> => {
                expect(method).equals(RequestMethod.GET);
                expect(resource).oneOf(['/search/shared', '/search']);
                return new Response(JSON.stringify({ search: [SearchTestData.SUBSTITUTE_SEARCH] }));
            };

            originalFilterSearchesByUserPermission = (SearchAPIClient as any).filterSearchesByUserPermission;
            (SearchAPIClient as any).filterSearchesByUserPermission = (searchArr: SearchCache[]): SearchCache[] => {
                return searchArr;
            }
        });

        after(() => {
            SearchAPIClient.executeRequest = originalExecRequest;
            (SearchAPIClient as any).filterSearchesByUserPermission = originalFilterSearchesByUserPermission;
        });

        it('Should execute a GET request to resource /search and /search/shared', async () => {
            const searches = await SearchAPIClient.loadAllSearches();
            expect(searches).not.undefined;
            expect(searches.length).equals(2);
        });

    });

    describe('saveSearch (without share)', () => {

        let originalExecRequest;

        before(() => {
            originalExecRequest = SearchAPIClient.executeRequest;
            SearchAPIClient.executeRequest = async (method: string, resource: string, body?: any): Promise<Response> => {
                expect(method).equals(RequestMethod.POST);
                expect(resource).equals('/search');
                expect(body).not.undefined;
                expect(body.search).not.undefined;
                expect(body.share).undefined;
                return new Response(null);
            };
        });

        after(() => {
            SearchAPIClient.executeRequest = originalExecRequest;
        });

        it('Should execute a POST request to resource /search', async () => {
            await SearchAPIClient.saveSearch(SearchTestData.SUBSTITUTE_SEARCH);
        });

    });

    describe('saveSearch (with share)', () => {

        let originalExecRequest;

        before(() => {
            originalExecRequest = SearchAPIClient.executeRequest;
            SearchAPIClient.executeRequest = async (method: string, resource: string, body?: any): Promise<Response> => {
                expect(method).equals(RequestMethod.POST);
                expect(resource).equals('/search');
                expect(body).not.undefined;
                expect(body.search).not.undefined;
                expect(body.share).true;
                return new Response(null);
            };
        });

        after(() => {
            SearchAPIClient.executeRequest = originalExecRequest;
        });

        it('Should execute a POST request to resource /search', async () => {
            await SearchAPIClient.saveSearch(SearchTestData.SUBSTITUTE_SEARCH, true);
        });

    });

    describe('saveSearchAsDefault', () => {

        let originalExecRequest;

        before(() => {
            originalExecRequest = SearchAPIClient.executeRequest;
            SearchAPIClient.executeRequest = async (method: string, resource: string, body?: any): Promise<Response> => {
                expect(method).equals(RequestMethod.POST);
                expect(resource).equals('/search/default');
                expect(body).not.undefined;
                expect(body.search).not.undefined;
                return new Response(null);
            };
        });

        after(() => {
            SearchAPIClient.executeRequest = originalExecRequest;
        });

        it('Should execute a POST request to resource /search/default', async () => {
            await SearchAPIClient.saveSearchAsDefault(SearchTestData.SUBSTITUTE_SEARCH);
        });

    });

    describe('loadDefaultUserSearch', () => {

        let originalExecRequest;

        before(() => {
            originalExecRequest = SearchAPIClient.executeRequest;
            SearchAPIClient.executeRequest = async (method: string, resource: string): Promise<Response> => {
                expect(method).equals(RequestMethod.GET);
                expect(resource).equals(`/search/default/${KIXObjectType.TICKET}`);
                return new Response(JSON.stringify({ search: SearchTestData.SUBSTITUTE_SEARCH }));
            };
        });

        after(() => {
            SearchAPIClient.executeRequest = originalExecRequest;
        });

        it('Should execute a GET request to resource /search/default/Ticket', async () => {
            const search = await SearchAPIClient.loadDefaultUserSearch(KIXObjectType.TICKET);
            expect(search).not.undefined;
        });

    });

    describe('deleteSearch', () => {

        let originalExecRequest;

        before(() => {
            originalExecRequest = SearchAPIClient.executeRequest;
            SearchAPIClient.executeRequest = async (method: string, resource: string): Promise<Response> => {
                expect(method).equals(RequestMethod.DELETE);
                expect(resource).equals(`/search/123`);
                return new Response(null);
            };
        });

        after(() => {
            SearchAPIClient.executeRequest = originalExecRequest;
        });

        it('Should execute a DELETE request to resource /search/123', async () => {
            await SearchAPIClient.deleteSearch('123');
        });

    });

    describe('deleteUserDefaultSearch', () => {

        let originalExecRequest;

        before(() => {
            originalExecRequest = SearchAPIClient.executeRequest;
            SearchAPIClient.executeRequest = async (method: string, resource: string): Promise<Response> => {
                expect(method).equals(RequestMethod.DELETE);
                expect(resource).equals(`/search/default/${KIXObjectType.TICKET}`);
                return new Response(null);
            };
        });

        after(() => {
            SearchAPIClient.executeRequest = originalExecRequest;
        });

        it('Should execute a DELETE request to resource /search/default/Ticket', async () => {
            await SearchAPIClient.deleteUserDefaultSearch(KIXObjectType.TICKET);
        });

    });

});