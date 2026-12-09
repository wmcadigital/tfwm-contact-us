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
const mapUrl = 'https://www.google.com/maps/search/?api=1&query=52.48,-1.89';

beforeEach(() => {
  GetMap.mockImplementation(() => <div id="answerMapDiv" />);
});

afterEach(() => {
  global.fetch = originalFetch;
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
              value: [[fieldName, location], ['address', 'Birmingham']],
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
      expect(JSON.parse(atob(JSON.parse(request.body).bodyHtml))[fieldName.toLowerCase()]).toBe(
        mapUrl
      );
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
  expect(JSON.parse(atob(JSON.parse(global.fetch.mock.calls[0][1].body).bodyHtml)).mappoint).toBe(
    mapUrl
  );
});

test('displays an ordinary postcode as text rather than a map', () => {
  const { container } = renderAnswers('postcode', jest.fn(), 'B1 1AA');
  expect(container.querySelector('#answers-container')).toHaveTextContent('B1 1AA');
  expect(container.querySelector('#answerMapDiv')).not.toBeInTheDocument();
});
