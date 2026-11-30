import { Version } from '@microsoft/sp-core-library';
import { BaseClientSideWebPart } from '@microsoft/sp-webpart-base';

/**
 * Thin host for PMR Central. The application itself is plain JavaScript shared with the
 * standalone build (pmr/js); `npm run assets` packs it into app.generated.js. This class only
 * tells it which site to use: all data stays in SharePoint lists on that site and every request
 * is made as the signed-in user.
 */
interface IPmrApp {
  mount(element: HTMLElement, options: { siteUrl: string }): void;
  unmount(): void;
}

// eslint-disable-next-line @typescript-eslint/no-require-imports
const app: IPmrApp = require('./app.generated.js');

export default class PmrCentralWebPart extends BaseClientSideWebPart<{}> {
  private _mounted: boolean = false;

  public render(): void {
    if (this._mounted) return;
    this._mounted = true;
    app.mount(this.domElement, { siteUrl: this.context.pageContext.web.absoluteUrl });
  }

  protected onDispose(): void {
    app.unmount();
  }

  protected get dataVersion(): Version {
    return Version.parse('1.0');
  }
}
