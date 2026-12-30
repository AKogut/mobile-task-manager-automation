import type { ChainablePromiseElement } from 'webdriverio';

import { isAndroid, isIos } from '../utils/platform';

export abstract class BasePage {
  protected el(testId: string): ChainablePromiseElement {
    return $(this.testIdSelector(testId));
  }

  private testIdSelector(testId: string): string {
    if (this.isAndroid()) {
      return `android=new UiSelector().resourceId("${testId}")`;
    }

    return `~${testId}`;
  }

  protected elByAccessibilityLabel(label: string): ChainablePromiseElement {
    if (this.isAndroid()) {
      return $(`android=new UiSelector().description("${label}")`);
    }

    return $(`-ios predicate string:label == "${label}"`);
  }

  protected async waitForDisplayed(
    testId: string,
    timeout = 10000,
  ): Promise<void> {
    await this.el(testId).waitForDisplayed({ timeout });
  }

  protected async tap(testId: string): Promise<void> {
    await this.el(testId).click();
  }

  protected async scrollIntoView(
    testId: string,
    maxSwipes = 8,
  ): Promise<boolean> {
    return this.scrollUntilDisplayed(testId, 'up', maxSwipes);
  }

  protected async scrollToTop(testId: string, maxSwipes = 8): Promise<boolean> {
    return this.scrollUntilDisplayed(testId, 'down', maxSwipes);
  }

  private async scrollUntilDisplayed(
    testId: string,
    direction: 'up' | 'down',
    maxSwipes: number,
  ): Promise<boolean> {
    const target = this.el(testId);

    if ((await target.isExisting()) && (await target.isDisplayed())) {
      return true;
    }

    if (this.isAndroid()) {
      return this.androidScrollIntoView(testId);
    }

    if (!(await target.isExisting())) {
      return false;
    }

    for (let swipe = 0; swipe < maxSwipes; swipe += 1) {
      await this.swipe(direction);

      if ((await target.isExisting()) && (await target.isDisplayed())) {
        return true;
      }
    }

    return (await target.isExisting()) && (await target.isDisplayed());
  }

  private async androidScrollIntoView(testId: string): Promise<boolean> {
    const selector =
      `android=new UiScrollable(new UiSelector().scrollable(true).instance(0))` +
      `.scrollIntoView(new UiSelector().resourceId("${testId}"))`;

    try {
      await $(selector).isExisting();
    } catch {
      return false;
    }

    const target = this.el(testId);

    return (await target.isExisting()) && (await target.isDisplayed());
  }

  private async swipe(direction: 'up' | 'down'): Promise<void> {
    const { width, height } = await browser.getWindowRect();
    const x = Math.round(width / 2);
    const farY = Math.round(height * 0.75);
    const nearY = Math.round(height * 0.3);
    const startY = direction === 'up' ? farY : nearY;
    const endY = direction === 'up' ? nearY : farY;

    await browser
      .action('pointer', { parameters: { pointerType: 'touch' } })
      .move({ x, y: startY })
      .down()
      .pause(100)
      .move({ duration: 500, x, y: endY })
      .up()
      .pause(250)
      .perform();
  }

  protected async typeText(
    testId: string,
    text: string,
    { keyByKey = false }: { keyByKey?: boolean } = {},
  ): Promise<void> {
    await this.el(testId).click();
    await this.el(testId).clearValue();

    if (text === '') {
      return;
    }

    const maxAttempts = 3;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      if (keyByKey) {
        const input = this.el(testId);

        for (const character of text) {
          await input.addValue(character);
        }
      } else {
        await this.el(testId).setValue(text);
      }

      if (await this.waitForFieldValue(testId, text)) {
        return;
      }

      await this.el(testId).click();
      await this.el(testId).clearValue();
    }

    throw new Error(`Failed to enter the expected text into "${testId}"`);
  }

  private async waitForFieldValue(
    testId: string,
    text: string,
  ): Promise<boolean> {
    try {
      await browser.waitUntil(async () => this.fieldHasValue(testId, text), {
        timeout: 5000,
      });

      return true;
    } catch {
      return false;
    }
  }

  protected async getInputValue(testId: string): Promise<string> {
    if (this.isAndroid()) {
      return this.el(testId).getText();
    }

    // wdio 10's getValue() reads the value property, which the iOS driver does not implement.
    return (await this.el(testId).getAttribute('value')) ?? '';
  }

  protected async isInputEmpty(testId: string): Promise<boolean> {
    const input = this.el(testId);

    if (this.isAndroid()) {
      return (await input.getAttribute('showing-hint')) === 'true';
    }

    const value = (await input.getAttribute('value')) ?? '';

    return (
      value === '' || value === (await input.getAttribute('placeholderValue'))
    );
  }

  private async fieldHasValue(
    testId: string,
    expected: string,
  ): Promise<boolean> {
    const actual = await this.getInputValue(testId);
    if (actual === expected) {
      return true;
    }
    const isMasked = /^[•*]+$/.test(actual);
    return isMasked && actual.length === expected.length;
  }

  protected async getText(testId: string): Promise<string> {
    return this.el(testId).getText();
  }

  protected async isElementDisplayed(testId: string): Promise<boolean> {
    const elements = browser.$$(this.testIdSelector(testId));
    const count = await elements.length;

    if (count === 0) {
      return false;
    }

    return elements[0].isDisplayed();
  }

  protected async isKeyboardShown(): Promise<boolean> {
    return browser.isKeyboardShown().catch(() => false);
  }

  public abstract isDisplayed(): Promise<boolean>;

  protected isAndroid(): boolean {
    return isAndroid();
  }

  protected isIos(): boolean {
    return isIos();
  }
}
