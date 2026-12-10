import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import GetMap from 'components/shared/Map/Map';
import { FormDataContext } from '../../../globalState';
import CheckYourAnswers from './CheckYourAnswers';

jest.mock('components/shared/Map/Map', () => jest.fn(() => <div id="answerMapDiv" />));
jest.mock('../../ContactUs/newData.json', () => ({
  pages: [{ currentStepId: 'test-form', emailIndex: 3, emailHeader: 'Enquiry' }],
}));

const originalFetch = global.fetch;
const originalEmailApiDryRun = process.env.REACT_APP_EMAIL_API_DRY_RUN;
const mapUrl = 'https://www.google.com/maps/search/?api=1&query=52.48,-1.89';

beforeEach(() => {
  process.env.REACT_APP_EMAIL_API_DRY_RUN = 'false';
  GetMap.mockImplementation(() => <div id="answerMapDiv" />);
});

afterEach(() => {
  global.fetch = originalFetch;
  if (originalEmailApiDryRun === undefined) {
    delete process.env.REACT_APP_EMAIL_API_DRY_RUN;
  } else {
    process.env.REACT_APP_EMAIL_API_DRY_RUN = originalEmailApiDryRun;
  }
  jest.restoreAllMocks();
});

const renderAnswers = (fieldName, dispatch, location = mapUrl) =>
  render(
    <FormDataContext.Provider
      value={[
        {
          formData: {
            address: {
              answerTitle: 'Where did the issue happen?',
              section: 'Your enquiry',
              value: [
                [fieldName, location],
                ['address', 'Birmingham'],
              ],
            },
          },
          formId: 'test-form',
          stepNum: 0,
        },
        dispatch,
      ]}
    >
      <CheckYourAnswers />
    </FormDataContext.Provider>
  );

test.each(['mapPoint', 'postcode'])(
  'retains the %s map and its location when submission is retried',
  async (fieldName) => {
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({ status: 500 })
      .mockResolvedValueOnce({ status: 200 });
    const dispatch = jest.fn();
    const { container } = renderAnswers(fieldName, dispatch);
    const map = container.querySelector('#answerMapDiv');
    expect(map).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText(/terms and conditions/i));
    fireEvent.click(screen.getByLabelText(/privacy policy/i));
    fireEvent.click(screen.getByText('Accept and send'));
    await screen.findByText('Sorry, there was a problem sending your form. Please try again.');
    expect(container.querySelector('#answerMapDiv')).toBe(map);

    fireEvent.click(screen.getByText('Accept and send'));
    await waitFor(() =>
      expect(dispatch).toHaveBeenCalledWith({
        type: 'CHANGE-PAGE',
        payload: { page: 'SUCCESS', stepNum: 0 },
      })
    );
    expect(container.querySelector('#answerMapDiv')).toBe(map);
    expect(global.fetch).toHaveBeenCalledTimes(2);
    global.fetch.mock.calls.forEach(([, request]) => {
      const payload = JSON.parse(atob(JSON.parse(request.body).bodyHtml));
      expect(payload[fieldName]).toBe(mapUrl);
      if (fieldName === 'mapPoint') expect(payload).not.toHaveProperty('postcode');
    });
  }
);

test('submits the location if the map element is unavailable', async () => {
  GetMap.mockImplementation(() => null);
  global.fetch = jest.fn().mockResolvedValue({ status: 200 });
  const dispatch = jest.fn();
  renderAnswers('mapPoint', dispatch);

  fireEvent.click(screen.getByLabelText(/terms and conditions/i));
  fireEvent.click(screen.getByLabelText(/privacy policy/i));
  fireEvent.click(screen.getByText('Accept and send'));
  await waitFor(() => expect(dispatch).toHaveBeenCalled());
  expect(JSON.parse(atob(JSON.parse(global.fetch.mock.calls[0][1].body).bodyHtml)).mapPoint).toBe(
    mapUrl
  );
});

test('logs the email payload without calling the API in dry-run mode', async () => {
  process.env.REACT_APP_EMAIL_API_DRY_RUN = 'true';
  global.fetch = jest.fn();
  const consoleLog = jest.spyOn(console, 'log').mockImplementation(() => {});
  const dispatch = jest.fn();
  renderAnswers('mapPoint', dispatch);

  fireEvent.click(screen.getByLabelText(/terms and conditions/i));
  fireEvent.click(screen.getByLabelText(/privacy policy/i));
  fireEvent.click(screen.getByText('Accept and send'));

  await waitFor(() =>
    expect(dispatch).toHaveBeenCalledWith({
      type: 'CHANGE-PAGE',
      payload: { page: 'SUCCESS', stepNum: 0 },
    })
  );
  expect(global.fetch).not.toHaveBeenCalled();
  expect(consoleLog).toHaveBeenCalledWith(
    'Email API dry run; request not sent:',
    expect.objectContaining({
      bodyHtml: expect.any(String),
      to: 3,
    })
  );
  const loggedPayload = consoleLog.mock.calls[0][1];
  expect(JSON.parse(atob(loggedPayload.bodyHtml)).mapPoint).toBe(mapUrl);
});

test('displays an ordinary postcode as text rather than a map', () => {
  const { container } = renderAnswers('postcode', jest.fn(), 'B1 1AA');
  expect(container.querySelector('#answers-container')).toHaveTextContent('B1 1AA');
  expect(container.querySelector('#answerMapDiv')).not.toBeInTheDocument();
});
